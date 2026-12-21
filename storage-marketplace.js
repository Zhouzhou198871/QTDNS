(()=>{"use strict";
const useCases=[
 {id:"website",name:"网站图片与静态资源",fit:"访问频繁、需要稳定低延迟读取。",choose:"优先比较容量、下载流量、请求次数、CDN/自定义域名能力。"},
 {id:"app",name:"应用附件与用户文件",fit:"上传与下载并存，文件归属和权限隔离重要。",choose:"优先比较单文件上限、API 请求限制、私有访问、生命周期与版本恢复。"},
 {id:"backup",name:"备份与长期归档",fit:"写入后较少读取，重点是长期保存与恢复成本。",choose:"优先比较保存周期、取回费用、版本策略、删除保护和恢复时效。"},
 {id:"media",name:"图片、音视频分发",fit:"文件较大，下载流量可能明显高于存储容量。",choose:"优先比较月度外网流量、单文件上限、区域、缓存/CDN 与超额计费。"}
];
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
function mount(root){
 const intro=root.querySelector(".storage-product-intro"),catalog=root.querySelector(".storage-catalog-section");
 if(!intro||!catalog||root.querySelector(".storage-buying-guide"))return;
 const guide=el("section","storage-buying-guide");
 const head=el("div","storage-guide-head");head.append(el("span","eyebrow","选购向导"),el("h3","","先按用途选，再比较套餐"),el("p","","对象存储的成本不只看容量，还要同时看下载流量、请求次数、区域、文件大小和数据保护。"));
 const field=el("label","storage-guide-select");field.append(el("span","","你的主要用途"));const select=el("select","");select.id="storageUseCaseSelect";useCases.forEach(x=>{const o=el("option","",x.name);o.value=x.id;select.append(o);});field.append(select);
 const summary=el("div","storage-guide-recommendation");summary.setAttribute("aria-live","polite");
 const render=()=>{const item=useCases.find(x=>x.id===select.value)||useCases[0];summary.replaceChildren(el("b","",item.name),el("p","",item.fit),el("p","",item.choose));};
 select.addEventListener("change",render);render();
 const checklist=el("div","storage-buying-checklist");
 const items=[
 ["容量","按当前文件总量估算，并为增长预留空间。"],
 ["下载流量","图片/视频/下载型业务重点看月度出网流量及超额单价。"],
 ["请求次数","大量小文件会产生更多 PUT、GET、LIST 等请求。"],
 ["区域与延迟","优先选择靠近主要用户的区域，并核对数据驻留要求。"],
 ["单文件与 API","核对最大上传文件、并发、签名 URL、兼容 API 与限速。"],
 ["数据保护","确认私有默认、版本恢复、删除保护、备份和生命周期策略。"],
 ["续费与超额","确认计费周期、自动续费、超额处理、到期后读写规则和退款条件。"]
 ];
 items.forEach(([name,desc])=>{const card=el("article","storage-check-item");card.append(el("b","",name),el("p","",desc));checklist.append(card);});
 const cost=el("div","storage-cost-disclosure");cost.append(el("b","","费用应当拆开看"),el("p","","存储容量费 + 请求费 + 下载/出网流量费 + 可选数据管理/加速费用。具体收费必须来自已核实的商品目录与服务商计费规则，不以估算数字冒充报价。"));
 const flow=el("ol","storage-purchase-flow");["选择用途与规格","对比套餐与完整费用","确认区域、超额和续费规则","创建订单并完成支付","支付回调验签后自动开通空间"].forEach(x=>flow.append(el("li","",x)));
 const gate=el("p","storage-sale-gate","购买入口只会在真实商品目录、订单创建、支付确认和自动开通链路全部可用后开放；未开放时不会创建假订单或扣款。");
 guide.append(head,field,summary,el("h4","storage-guide-subtitle","购买前逐项核对"),checklist,cost,el("h4","storage-guide-subtitle","标准购买流程"),flow,gate);
 intro.after(guide);
}
function start(){
 const scan=()=>{const root=document.querySelector("#storageContent");if(root)mount(root);};
 scan();const observer=new MutationObserver(scan);observer.observe(document.documentElement,{childList:true,subtree:true});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();