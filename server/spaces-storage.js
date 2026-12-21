"use strict";
const crypto=require("node:crypto");
const fs=require("node:fs/promises");
const path=require("node:path");
function sha256(value){return crypto.createHash("sha256").update(value).digest("hex");}
function hmac(key,value,encoding){return crypto.createHmac("sha256",key).update(value).digest(encoding);}
function awsEncode(value){return encodeURIComponent(String(value)).replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());}
function xmlDecode(value){return String(value).replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'");}
function contentType(file){const ext=path.extname(file).toLowerCase();return ({".html":"text/html; charset=utf-8",".htm":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".txt":"text/plain; charset=utf-8",".xml":"application/xml; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".gif":"image/gif",".ico":"image/x-icon",".avif":"image/avif",".pdf":"application/pdf",".woff":"font/woff",".woff2":"font/woff2",".ttf":"font/ttf",".otf":"font/otf",".mp4":"video/mp4",".webm":"video/webm",".mp3":"audio/mpeg",".ogg":"audio/ogg",".wav":"audio/wav"})[ext]||"application/octet-stream";}
function createSpacesStorageProvider({env=process.env,fetchImpl=fetch,clock=()=>new Date()}={}){
 const accessKey=String(env.DO_SPACES_KEY||"").trim(),secret=String(env.DO_SPACES_SECRET||"").trim(),region=String(env.DO_SPACES_REGION||"").trim(),bucket=String(env.DO_SPACES_BUCKET||"").trim(),endpoint=String(env.DO_SPACES_ENDPOINT||"").trim(),cdnEndpoint=String(env.DO_SPACES_CDN_ENDPOINT||"").trim(),maxUploadBytes=Math.max(1024,Math.min(1073741824,Math.floor(Number(env.QTDNS_STORAGE_MAX_UPLOAD_BYTES)||20971520)));
 if(!accessKey||!secret||!region||!bucket||!endpoint)return null;
 const origin=new URL(endpoint);if(origin.protocol!=="https:")throw Error("SPACES_ENDPOINT_MUST_USE_HTTPS");
 const host=origin.hostname===bucket||origin.hostname.startsWith(bucket+".")?origin.hostname:bucket+"."+origin.hostname;
 const basePath=origin.pathname.replace(/\/$/,"");
 function makeUrl(key,query=[]){const encoded=String(key||"").split("/").map(awsEncode).join("/");const url=new URL(origin.protocol+"//"+host+(basePath||"")+(encoded?"/"+encoded:"/"));if(query.length){query.sort((a,b)=>awsEncode(a[0]).localeCompare(awsEncode(b[0]))||awsEncode(a[1]).localeCompare(awsEncode(b[1])));url.search=query.map(([k,v])=>awsEncode(k)+"="+awsEncode(v)).join("&");}return url;}
 async function request(method,key,{body=Buffer.alloc(0),type="",acl=false,cacheControl="",query=[]}={}){
  const payload=Buffer.isBuffer(body)?body:Buffer.from(body||"");const url=makeUrl(key,query),now=clock(),amzDate=now.toISOString().replace(/[:-]|\.\d{3}/g,"");const date=amzDate.slice(0,8),payloadHash=sha256(payload);
  const headers={host,"x-amz-content-sha256":payloadHash,"x-amz-date":amzDate};if(type)headers["content-type"]=type;if(cacheControl)headers["cache-control"]=cacheControl;
  const names=Object.keys(headers).sort(),canonicalHeaders=names.map(k=>k+":"+String(headers[k]).trim().replace(/\s+/g," ")+"\n").join(""),signedHeaders=names.join(";"),canonicalQuery=url.search?url.search.slice(1):"",canonicalRequest=[method,url.pathname,canonicalQuery,canonicalHeaders,signedHeaders,payloadHash].join("\n"),scope=date+"/"+region+"/s3/aws4_request",stringToSign="AWS4-HMAC-SHA256\n"+amzDate+"\n"+scope+"\n"+sha256(canonicalRequest);
  const kDate=hmac("AWS4"+secret,date),kRegion=hmac(kDate,region),kService=hmac(kRegion,"s3"),kSigning=hmac(kService,"aws4_request"),signature=hmac(kSigning,stringToSign,"hex");
  const auth="AWS4-HMAC-SHA256 Credential="+accessKey+"/"+scope+", SignedHeaders="+signedHeaders+", Signature="+signature;
  const response=await fetchImpl(url,{method,headers:{...headers,Authorization:auth},body:method==="PUT"?payload:undefined,signal:AbortSignal.timeout(30000)});
  if(!response.ok){const text=await response.text().catch(()=>"");const error=Error("SPACES_HTTP_"+response.status);error.status=response.status;error.code=(text.match(/<Code>([^<]+)/)||[])[1]||"";throw error;}
  return response;
 }
 async function presignUrl(method,key,{expiresIn=300,contentType:requestedType=""}={}){
  method=String(method||"GET").toUpperCase();if(!["GET","PUT"].includes(method))throw Error("SPACES_SIGNED_METHOD_NOT_ALLOWED");
  const expires=Math.max(60,Math.min(600,Math.floor(Number(expiresIn)||300))),now=clock(),amzDate=now.toISOString().replace(/[:-]|\.\d{3}/g,""),date=amzDate.slice(0,8),scope=date+"/"+region+"/s3/aws4_request",url=makeUrl(key,[]);
  // Presigned URLs use assets.lynli.me as the signing Host; object API requests
  // and uploads continue to use the configured native DigitalOcean Spaces endpoint.
  const signingHost=cdnEndpoint?new URL(cdnEndpoint).host:host;
  const type=method==="PUT"?String(requestedType||"").trim():"",signedHeaders=type?"content-type;host":"host";
  const params=[["X-Amz-Algorithm","AWS4-HMAC-SHA256"],["X-Amz-Credential",accessKey+"/"+scope],["X-Amz-Date",amzDate],["X-Amz-Expires",String(expires)],["X-Amz-SignedHeaders",signedHeaders]];
  const canonicalQuery=params.slice().sort((a,b)=>awsEncode(a[0]).localeCompare(awsEncode(b[0]))||awsEncode(a[1]).localeCompare(awsEncode(b[1]))).map(([k,v])=>awsEncode(k)+"="+awsEncode(v)).join("&");
  const canonicalHeaders=(type?"content-type:"+type.replace(/\s+/g," ")+"\n":"")+"host:"+signingHost+"\n";
  const canonicalRequest=[method,url.pathname,canonicalQuery,canonicalHeaders,signedHeaders,"UNSIGNED-PAYLOAD"].join("\n");
  const stringToSign="AWS4-HMAC-SHA256\n"+amzDate+"\n"+scope+"\n"+sha256(canonicalRequest);
  const kDate=hmac("AWS4"+secret,date),kRegion=hmac(kDate,region),kService=hmac(kRegion,"s3"),kSigning=hmac(kService,"aws4_request"),signature=hmac(kSigning,stringToSign,"hex");
  url.search=canonicalQuery+"&X-Amz-Signature="+signature;
  if(cdnEndpoint)url.host="assets.lynli.me";
  return {url:url.toString(),expiresAt:new Date(now.getTime()+expires*1000).toISOString()};
 }
 async function putObject(key,body,{type="application/octet-stream",publicRead=false,cacheControl=""}={}){const data=Buffer.isBuffer(body)?body:Buffer.from(body);if(data.length>maxUploadBytes)throw Object.assign(Error("STORAGE_UPLOAD_TOO_LARGE"),{status:413,maxBytes:maxUploadBytes});const cache=cacheControl||(publicRead?"public, max-age=60":"private, no-store");await request("PUT",key,{body:data,type,acl:false,cacheControl:"private, no-store"});return {key,bytes:data.length,contentType:type,etag:sha256(data),url:publicRead?publicUrl(key):""};}
 async function getObject(key){const r=await request("GET",key);return Buffer.from(await r.arrayBuffer());}
 async function headObject(key){const r=await request("HEAD",key);return {status:r.status,contentLength:Number(r.headers.get("content-length")||0),contentType:r.headers.get("content-type")||"application/octet-stream",etag:String(r.headers.get("etag")||"").replace(/^"|"$/g,""),lastModified:r.headers.get("last-modified")||null,cacheControl:r.headers.get("cache-control")||"private, no-store"};}
 async function getObjectWithMetadata(key){const r=await request("GET",key);return {body:Buffer.from(await r.arrayBuffer()),contentLength:Number(r.headers.get("content-length")||0),contentType:r.headers.get("content-type")||"application/octet-stream",etag:String(r.headers.get("etag")||"").replace(/^"|"$/g,""),lastModified:r.headers.get("last-modified")||null,cacheControl:r.headers.get("cache-control")||"private, no-store"};}
 async function deleteObject(key){await request("DELETE",key);return true;}
 async function deleteObjects(keys){const results=[];for(const key of [...new Set((Array.isArray(keys)?keys:[]).map(String))]){await deleteObject(key);results.push(key);}return {deleted:results.length,keys:results};}
 async function deletePrefix(prefix){const keys=await listObjects(prefix);for(const key of keys)await deleteObject(key);return keys.length;}
 async function listObjects(prefix){let token="",all=[];do{const query=[["list-type","2"],["prefix",prefix]];if(token)query.push(["continuation-token",token]);const r=await request("GET","",{query});const xml=await r.text();for(const m of xml.matchAll(/<Key>([\s\S]*?)<\/Key>/g))all.push(xmlDecode(m[1]));const trunc=/<IsTruncated>true<\/IsTruncated>/.test(xml);token=trunc?xmlDecode((xml.match(/<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/)||[])[1]||""):"";if(trunc&&!token)throw Error("SPACES_LIST_TOKEN_MISSING");}while(token);return all;}
 async function listObjectsPage(prefix,{limit=50,cursor="",search=""}={}){const size=Math.max(1,Math.min(100,Math.floor(Number(limit)||50))),query=[["list-type","2"],["prefix",String(prefix||"")],["max-keys",String(size)]];if(cursor)query.push(["continuation-token",String(cursor)]);const r=await request("GET","",{query}),xml=await r.text(),objects=[];for(const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)){const part=m[1],read=tag=>{const v=(part.match(new RegExp("<"+tag+">([\\s\\S]*?)</"+tag+">"))||[])[1];return v===undefined?"":xmlDecode(v);},key=read("Key");if(!key)continue;const row={key,size:Number(read("Size")||0),etag:read("ETag").replace(/^"|"$/g,""),lastModified:read("LastModified")||null,storageClass:read("StorageClass")||"STANDARD"};if(!search||key.toLowerCase().includes(String(search).toLowerCase()))objects.push(row);}const truncated=/<IsTruncated>true<\/IsTruncated>/.test(xml),nextCursor=truncated?xmlDecode((xml.match(/<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/)||[])[1]||""):"";return {objects,nextCursor:nextCursor||null,hasMore:Boolean(truncated&&nextCursor),limit:size};}
 async function putDirectory(dir,prefix){const files=[];async function walk(base,rel=""){for(const entry of await fs.readdir(base,{withFileTypes:true})){const full=path.join(base,entry.name),name=rel?rel+"/"+entry.name:entry.name;if(entry.isSymbolicLink())throw Error("SPACES_SYMLINK_NOT_ALLOWED");if(entry.isDirectory())await walk(full,name);else if(entry.isFile())files.push({full,key:prefix.replace(/\/$/,"")+"/"+name});else throw Error("SPACES_FILE_TYPE_NOT_ALLOWED");}}await walk(dir);let bytes=0;for(const file of files){const data=await fs.readFile(file.full);await putObject(file.key,data,{type:contentType(file.full),publicRead:false,cacheControl:"private, no-store"});bytes+=data.length;}return {objects:files.length,bytes,prefix,cdnUrl:publicUrl(prefix)};}
 function publicUrl(key){if(!cdnEndpoint)return "";return cdnEndpoint.replace(/\/$/,"")+"/"+String(key).split("/").map(awsEncode).join("/");}
 return {enabled:true,provider:"spaces",bucket,region,supportsUploadSizeLimit:true,maxUploadBytes,putObject,getObject,getObjectWithMetadata,headObject,deleteObject,deleteObjects,listObjects,listObjectsPage,deletePrefix,putDirectory,publicUrl,presignUrl};
}
module.exports={createSpacesStorageProvider,contentType};
