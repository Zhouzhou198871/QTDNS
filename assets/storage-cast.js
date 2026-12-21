/* QTDNS public-media casting adapter.
 * Uses xgplayer-cast for AirPlay (Safari) and Chromecast (Chrome).
 * Important: private signed media URLs are deliberately never passed to this adapter.
 * Browsers do not expose a safe API for silent LAN device enumeration: Chromecast SDK
 * and Safari/WebKit's native AirPlay picker perform receiver discovery after user intent.
 */
(()=>{"use strict";
const loaded={promise:null,instances:new WeakMap()};
const CDN="https://cdn.jsdelivr.net/npm/xgplayer@3.0.27/dist/index.min.css";
function secureReceiverUrl(url){try{const u=new URL(url,location.href);return u.protocol==="https:"&&u.origin!=="null";}catch{return false;}}
function supportsProtocol(){const ua=navigator.userAgent||"",safari=/Safari/i.test(ua)&&!/Chrome|CriOS|Chromium|Android/i.test(ua),video=document.createElement("video");return (safari&&typeof video.webkitShowPlaybackTargetPicker==="function")||(/Chrome|Chromium|CriOS/i.test(ua));}
async function load(){if(loaded.promise)return loaded.promise;loaded.promise=(async()=>{if(!window.isSecureContext)throw Error("投屏仅支持 HTTPS 环境");if(!supportsProtocol())throw Error("当前浏览器不支持 AirPlay 或 Chromecast");if(!document.querySelector('link[data-qtdns-xgplayer-css]')){const css=document.createElement("link");css.rel="stylesheet";css.href=CDN;css.dataset.qtdnsXgplayerCss="1";document.head.append(css);}const [core,cast]=await Promise.all([import("xgplayer"),import("https://esm.sh/xgplayer-cast@3.0.26?external=xgplayer")]);const Player=core.default||core.Player,CastPlugin=cast.default||cast.CastPlugin;if(typeof Player!=="function"||!CastPlugin)throw Error("投屏播放器插件加载失败");return {Player,CastPlugin};})();try{return await loaded.promise;}catch(e){loaded.promise=null;throw e;}}
async function mount({container,url,mime,title,mediaType}){if(!container||!secureReceiverUrl(url))throw Error("媒体地址必须为 HTTPS 直链");const {Player,CastPlugin}=await load();const id="qtdns-cast-"+Math.random().toString(36).slice(2);container.id=id;const player=new Player({id,url,width:"100%",height:mediaType==="audio"?100:360,mediaType,contentType:mime,plugins:[CastPlugin],cast:{showIcon:true,airplay:true,chromecast:true},playsinline:true,preload:"metadata",videoStyle:{width:"100%",maxHeight:"65vh"},closeVideoDblclick:true});player.on?.("cast_error",event=>{container.dataset.castError=String(event?.message||"投屏失败");});player.on?.("cast_target_change",event=>{container.dataset.casting=event?.isCasting?"true":"false";});loaded.instances.set(container,player);return player;}
function destroy(container){const player=loaded.instances.get(container);if(player){try{player.destroy();}catch{}loaded.instances.delete(container);}}
window.QTDNSMediaCast=Object.freeze({mount,destroy,eligible({mode,url}){return mode==="public-read"&&window.isSecureContext&&secureReceiverUrl(url)&&supportsProtocol();},supportsProtocol});
})();
