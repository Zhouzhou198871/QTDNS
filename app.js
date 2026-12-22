/* QT DNS asset build: 2026.12.22-mail-product-removal-release9 */
window.__QTDNS_ASSET_BUILD__ = "2026.12.22-global-card-system-1";
(() => {
  const $ = (selector) => document.querySelector(selector);
  const pages = ["home", "domains", "orders", "records", "me", "service", "ssl", "sites", "storage", "servers", "monitoring", "ai", "developer", "redeem"];
  const toast = (message) => {
    const element = $("#toast");
    element.textContent = message;
    element.classList.add("show");
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => element.classList.remove("show"), 2400);
  };

  const legalContent = {
    terms:{title:"服务条款",sections:[
      ["服务说明","QT DNS（晴天域礼）为用户提供域名查询、二级域名领取、DNS 解析管理与积分邀请权益。"],
      ["账号与身份","用户可通过 QT DNS 小程序、机器人或网页登录进入，需遵守平台账号与社群规则；权益操作可能需要完成群成员与身份核验。"],
      ["二级域名","免费二级域名由平台提供基础池，用户选择前缀领取；域名所有权归平台所有，用户享有约定期限内的使用权。平台不承诺免费域名永久有效。"],
      ["使用规范","禁止将域名、解析或邮件服务用于钓鱼、诈骗、赌博、色情、侵权、恶意软件、攻击及垃圾邮件等违法违规用途。违规可立即冻结、停止解析或回收。"],
      ["期限与回收","首次领取初始 30 天；按规则满足条件可自动升级至 60 天、90 天；积分可兑换 90 天、180 天。退出任一受监控交流群将立即冻结，24 小时内未恢复将自动回收并释放前缀。"],
      ["服务变更","因网络、政策、风控或服务原因，部分查询、注册、解析或申请能力可能暂停或调整；我们会尽快恢复并给出中性提示。"],
      ["责任限制","因用户提供错误信息、违规使用、主动泄露账号或不可抗力造成的损失，平台在法律法规允许范围内不承担责任。"]
    ]},
    domainTerms:{title:"域名使用服务条款",sections:[
      ["适用范围","本条款适用于晴天域礼提供的域名查询、免费二级域名领取、正式域名管理、DNS 解析及相关域名服务。"],
      ["域名权属与使用","正式域名的注册人与权利义务以域名注册管理机构及注册服务规则为准；免费二级域名的基础域名归平台所有，用户仅在有效期限和规则范围内享有使用权。"],
      ["信息准确与续期","用户应确保注册资料、联系人和解析配置准确，并自行关注域名期限、续期、转移及到期状态。因资料错误、未及时续期或违反规则造成的影响由用户承担相应责任。"],
      ["禁止用途","不得使用域名从事钓鱼、诈骗、垃圾邮件、恶意软件、侵权、攻击、违法内容传播或其他违反法律法规及平台规则的行为。"],
      ["暂停与处置","发生安全风险、违法违规、权属争议或监管要求时，平台可按适用规则限制相关功能、暂停解析或回收平台提供的免费二级域名。"],
      ["规则衔接","本条款与《服务条款》共同适用；涉及域名注册管理机构或相关服务规则的事项，用户亦应遵守对应规则。"]
    ]},
    privacy:{title:"隐私政策",sections:[
      ["我们收集的信息","QT DNS 小程序或机器人用户标识、网页登录邮箱或第三方授权服务返回的公开账号编号/用户名/头像、群成员状态、签到与积分记录、二级域名领取与解析记录、订单与申请记录、邀请关系，以及用于反刷号风控的 IP、设备标识与异常行为日志。"],
      ["信息用途","账号登录、身份与群成员核验、发放与回收权益、域名与解析管理、订单处理、反欺诈与安全风控、客服支持与服务改进。"],
      ["信息共享","除完成域名解析、基础设施申请或法律法规要求外，不向无关第三方出售或提供你的个人信息；合作服务仅作为后端技术处理，不在前端展示。"],
      ["信息存储与保护","数据保存在服务端受控环境，敏感配置不进入公开代码库；我们采取权限控制、日志审计与最小化访问措施。"],
      ["用户权利","你可在“我的”中查看资产、积分、邀请与申请记录；如需更正或注销账号数据，可通过官方客服 平台客服入口 联系处理。"],
      ["政策更新","规则调整将在小程序内公示，继续使用视为接受更新后的政策。"]
    ]},
    safety:{title:"安全提示与免责声明",sections:[
      ["仅限合法合规用途","个人主页、正常网站/应用与技术测试；禁止任何违法违规与滥用行为。"],
      ["公平使用","禁止批量注册小号、互刷邀请、设备伪装、攻击服务、滥用查询频率、恶意占用前缀。"],
      ["域名规范","二级域名不得用于冒充本平台、仿冒知名品牌、传播恶意内容或诱导欺诈。"],
      ["平台处置","平台有权对异常账号采取限制领取、冻结域名、撤销奖励、封禁账号等措施。"],
      ["异常反馈","发现异常请立即通过官方客服 平台客服入口 反馈。"],
      ["安全与反诈提醒","官方客服不会主动索要验证码、密码、支付密码或私钥。请勿点击陌生链接或向他人透露账号凭证；所有域名与解析变更请在晴天域礼内操作。不要将域名或站点用于收集他人隐私、仿冒登录页或传播恶意程序。如遇冒充客服、索要钱财或异常扣费，请立即停止操作并通过官方客服核实。"],
      ["免责声明","平台服务受网络环境、注册规则及用户操作影响；页面说明不构成对服务连续性、域名可用性或特定用途适配性的保证。用户应确保提交信息及使用行为合法合规。法律法规不允许排除的责任不因本提示而免除。"]
    ]},
    points:{title:"积分与邀请规则",sections:[
      ["每日签到","每日在指定交流群签到 +10 积分；非指定群或异常签到不计入。"],
      ["领取资格","首次签到获得 1 次二级域名领取资格，初始有效期 30 天；满 7 天升级 60 天，有效关注与群成员身份满 30 天升级 90 天；冻结期间不计时。"],
      ["积分兑换","300 积分兑换 90 天，500 积分兑换 180 天；兑换后按服务端记录发放，防止重复发放。"],
      ["邀请奖励","邀请永久绑定：有效邀请满 5 人可解锁被邀请人消费金额 5% 返现，返现计入邀请人余额；满 10 / 15 / 20 人分别额外赠送 2 / 4 / 6 次领取资格，与返现可叠加。"],
      ["防止异常参与","被邀请人需真实入群并在指定群完成首次签到，延迟 24 小时复核后结算；同 IP、同设备、互刷、机器人号、秒退群等不计入，已发奖励可撤销回冲；每位邀请人每日最多计入 20 人。"],
      ["资格变更","取消关注或退出任一受监控群，邀请资格与域名按规则冻结/回收。"]
    ]},
    transactions:{title:"交易与订单说明",sections:[
      ["查询与报价","域名搜索展示的可用性与报价以实时服务校验和最终确认页为准；暂不可查询时以中性提示展示，不生成虚假可购结果。"],
      ["提交前确认","下单前请确认域名、后缀、年限、价格与联系人信息；订单提交后按状态页显示处理进度。"],
      ["订单异常","若可用性变化、提交失败或异常中断，订单将取消或回滚，不会重复扣款。"],
      ["服务申请","系统通知邮件仅发送验证码、工单、订单与域名到期提醒。"],
      ["权益记录","积分、返现与资格以服务端记录为准，异常交易将复核并撤销。"]
    ]},
    contact:{title:"联系客服",sections:[
      ["官方客服","官方客服：平台客服入口。请通过本平台内的客服入口联系。"],
      ["账号安全","官方客服不会主动索要验证码、密码、支付密码或私钥。请勿向任何人透露账号凭证。"],
      ["问题反馈","联系时请简要说明问题、相关域名或订单编号，并避免发送密码、验证码及其他敏感凭证。"]
    ]}
  };
  const legalDialog=$("#legalDialog");
  const browserAuthTitle=$("#browserAuthTitle");
  const browserRecoveryPanel=$("#browserRecoveryPanel");
  const browserAuthTabs=$(".browser-auth-tabs");
  const browserLoginPanel=$("#browserLoginPanel");
  const browserRegisterPanel=$("#browserRegisterPanel");
  const browserAuthStatus=$("#browserAuthStatus");
  const legalDialogTitle=$("#legalDialogTitle");
  const legalDialogBody=$("#legalDialogBody");
  function openLegal(key){
    const entry=legalContent[key]; if(!entry||!legalDialog)return;
    legalDialogTitle.textContent=entry.title; legalDialogBody.replaceChildren();
    for(const section of entry.sections){
      const article=document.createElement("section"); article.className="legal-copy-section";
      const heading=document.createElement("h3"); heading.textContent=section[0];
      const paragraph=document.createElement("p"); paragraph.textContent=section[1];
      article.append(heading,paragraph); legalDialogBody.append(article);
    }
    if(typeof legalDialog.showModal==="function")legalDialog.showModal();else legalDialog.setAttribute("open","");
    legalDialogBody.scrollTop=0;
  }
  document.querySelectorAll("[data-legal]").forEach(button=>button.addEventListener("click",()=>openLegal(button.dataset.legal)));
  function showPasswordRecoveryPage(){
    if(browserAuthTabs)browserAuthTabs.hidden=true;
    if(browserLoginPanel)browserLoginPanel.hidden=true;
    if(browserRegisterPanel)browserRegisterPanel.hidden=true;
    if(browserRecoveryPanel)browserRecoveryPanel.hidden=false;
    if(browserAuthTitle)browserAuthTitle.textContent="找回密码";
    if(browserAuthStatus)browserAuthStatus.hidden=true;
    if(recoveryEmail)recoveryEmail.value=String($("#browserLoginEmail")?.value||"");
    setRecoveryStatus("请使用注册时的邮箱接收验证码。");
    updateRecoveryButton();
    recoveryEmail?.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:"smooth"});
  }
  function showPasswordLoginPage(message=""){
    if(browserAuthTabs)browserAuthTabs.hidden=false;
    if(browserRecoveryPanel)browserRecoveryPanel.hidden=true;
    if(browserAuthTitle)browserAuthTitle.textContent="登录";
    if(browserAuthStatus)browserAuthStatus.hidden=false;
    selectAuthTab("login");
    if(message)setBrowserAuthStatus(message,"success");
    window.scrollTo({top:0,behavior:"smooth"});
  }
  $("#openPasswordRecovery")?.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();showPasswordRecoveryPage();},{capture:true});
  $("#backToBrowserLogin")?.addEventListener("click",()=>showPasswordLoginPage());
  function closeLegal(){if(legalDialog&&legalDialog.open)legalDialog.close();}
  $("#closeLegalDialog")?.addEventListener("click",closeLegal);
  $("#confirmLegalDialog")?.addEventListener("click",closeLegal);
  legalDialog?.addEventListener("click",event=>{if(event.target===legalDialog)closeLegal();});
  legalDialog?.addEventListener("cancel",event=>{event.preventDefault();closeLegal();});

  const notifySdkError = (action, error) => console.warn(`SafeW ${action} failed`, error);
  const safely = (action, callback) => {
    try {
      callback();
    } catch (error) {
      notifySdkError(action, error);
    }
  };

  const safeW = window.SafeW && window.SafeW.WebApp;
  const backButton = safeW && safeW.BackButton;
  const apiBase = String(window.QTDNS_API_BASE || "").replace(/\/+$/, "");
  let safeUser = null;
  let browserUser = null;
  if (safeW) document.body.classList.add("safew-container");
  let clientDeviceId = "";
  try {
    clientDeviceId = window.localStorage.getItem("qtdns-device-id") || window.crypto.randomUUID();
    window.localStorage.setItem("qtdns-device-id", clientDeviceId);
  } catch {
    try { clientDeviceId = window.crypto.randomUUID(); } catch {}
  }

  async function apiRequest(path, options = {}) {
    const headers = { Accept: "application/json" };
    if (clientDeviceId) headers["X-Device-Id"] = clientDeviceId;
    if (options.body !== undefined) headers["Content-Type"] = "application/json";
    if (options.rawBody !== undefined && !options.headers?.["Content-Type"]) headers["Content-Type"] = "application/octet-stream";
    if (safeW && safeW.initData) headers["X-SafeW-Init-Data"] = safeW.initData;
    const response = await fetch(`${apiBase}${path}`, {
      ...options,
      credentials: "include",
      headers: { ...headers, ...options.headers },
      body: options.rawBody !== undefined ? options.rawBody : options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const responseText = await response.text();
    let data = {};
    if (responseText) {
      try {
        data = JSON.parse(responseText);
      } catch {
        throw new Error("暂时无法识别响应，请稍后重试。");
      }
    }
    if (!response.ok) { const raw=String(data.message||""); const error=new Error(response.status>=500?"查询服务暂不可用，请稍后重试。":raw||"操作暂时无法完成，请稍后重试。"); error.code=String(data.code||""); throw error; }
    return data;
  }

  function setBrowserAuthStatus(message, state = "") {
    const status = $("#browserAuthStatus");
    if (!status) return;
    status.textContent = message;
    if (state) status.dataset.state = state;
    else delete status.dataset.state;
  }
  const browserEmailInput = $("#browserEmail");
  const browserEmailCode = $("#browserEmailCode");
  const browserRegisterPassword = $("#browserRegisterPassword");
  const browserInviteCode = $("#browserInviteCode");
  const sendBrowserEmailCode = $("#sendBrowserEmailCode");
  const unsupportedEmailDialog = $("#unsupportedEmailDialog");
  const closeUnsupportedEmailDialog = () => {
    if (unsupportedEmailDialog?.open) unsupportedEmailDialog.close();
  };
  $("#closeUnsupportedEmailDialog")?.addEventListener("click", closeUnsupportedEmailDialog);
  $("#confirmUnsupportedEmailDialog")?.addEventListener("click", closeUnsupportedEmailDialog);
  unsupportedEmailDialog?.addEventListener("click", event => {
    if (event.target === unsupportedEmailDialog) closeUnsupportedEmailDialog();
  });
  function isUnsupportedRegistrationEmailError(error) {
    const message = String(error?.message || "");
    const code = String(error?.code || "");
    return code === "EMAIL_DOMAIN_NOT_SUPPORTED" ||
      /邮箱域名.{0,12}(?:不支持|不在支持范围|暂不支持)|(?:不支持|暂不支持).{0,12}邮箱域名|仅支持.{0,30}(?:公共邮箱|教育邮箱)/i.test(message);
  }
  const browserEmailSubmit = $("#browserEmailSubmit");
  const browserEmailForm = $("#browserEmailForm");
  const agreeTerms = $("#browserRegisterAgreement");
  let browserEmailProviderReady = false;
  function updateBrowserRegisterSubmit() {
    if (browserEmailSubmit) browserEmailSubmit.disabled = !browserEmailProviderReady || !agreeTerms?.checked;
  }
  agreeTerms?.addEventListener("change", updateBrowserRegisterSubmit);
  const browserPasswordForm = $("#browserPasswordForm");
  const browserLoginEmail = $("#browserLoginEmail");
  const browserLoginPassword = $("#browserLoginPassword");
  const browserPasswordSubmit = $("#browserPasswordSubmit");
  const rememberBrowserPassword = $("#rememberBrowserPassword");
  const codeHostLogin = $("#browserCodeHostLogin");
  try {
    const remembered = window.localStorage.getItem("qtdns-remember-password") !== "false";
    if (rememberBrowserPassword) rememberBrowserPassword.checked = remembered;
    if (browserLoginPassword) browserLoginPassword.autocomplete = remembered ? "current-password" : "off";
  } catch {}
  rememberBrowserPassword?.addEventListener("change", () => {
    try { window.localStorage.setItem("qtdns-remember-password", String(rememberBrowserPassword.checked)); } catch {}
    if (browserLoginPassword) browserLoginPassword.autocomplete = rememberBrowserPassword.checked ? "current-password" : "off";
  });
  const emailLooksValid = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
  const browserSessionPromise = apiRequest("/api/v1/auth/session").then(async session => {
    if (safeW && safeW.initData) {
      const miniApp = await apiRequest("/api/safew/auth", { method: "POST", body: { initData: safeW.initData } });
      return { ...miniApp, providers: session.providers, miniApp: true };
    }
    return session;
  }).catch(() => null);

  function browserAuthPromiseStatus() {
    const authResult = new URLSearchParams(location.search).get("auth");
    if (authResult) setBrowserAuthStatus(authResult === "cancelled" ? "你已取消授权，可继续使用邮箱密码登录。" : authResult === "expired" ? "授权已过期，请重新发起登录。" : authResult === "unavailable" ? "该登录方式暂不可用，请使用邮箱密码登录。" : "授权暂未完成，请重试或使用邮箱密码登录。", "error");
    browserSessionPromise.then(session => {
      if (session?.authenticated) return;
      if (!session) {
        setBrowserAuthStatus(safeW ? "身份信息暂不可确认，请从晴天域礼入口重新打开，或使用邮箱注册。" : "登录服务暂时无法连接，请稍后刷新重试。", "error");
        return;
      }
      if (sendBrowserEmailCode) {
        sendBrowserEmailCode.dataset.ready = String(Boolean(session.providers?.email));
        sendBrowserEmailCode.disabled = !session.providers?.email;
      }
      browserEmailProviderReady = Boolean(session.providers?.email);
      updateBrowserRegisterSubmit();
      if (codeHostLogin) { codeHostLogin.hidden = false; codeHostLogin.dataset.ready = String(Boolean(session.providers?.codeHost)); codeHostLogin.setAttribute("aria-disabled", String(!session.providers?.codeHost)); }
      if (sendRecoveryCode) { sendRecoveryCode.disabled = !session.providers?.passwordReset; sendRecoveryCode.dataset.ready = String(Boolean(session.providers?.passwordReset)); }
      const providersReady = Boolean(session.providers?.email || session.providers?.codeHost);
      if (providersReady) setBrowserAuthStatus("");
      else setBrowserAuthStatus("登录服务暂未配置，请稍后重试。", "error");
    });
  }
  browserAuthPromiseStatus();

  const authTabs = [...document.querySelectorAll("[data-auth-tab]")];
  function selectAuthTab(tab) {
    if(browserAuthTabs)browserAuthTabs.hidden=false;
    if(browserRecoveryPanel)browserRecoveryPanel.hidden=true;
    if(browserAuthTitle)browserAuthTitle.textContent=tab==="login"?"登录":"注册";
    for (const button of authTabs) {
      const active = button.dataset.authTab === tab;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", String(active));
    }
    $("#browserLoginPanel").hidden = tab !== "login";
    $("#browserRegisterPanel").hidden = tab !== "register";
    $("#browserLoginPanel").classList.toggle("active", tab === "login");
    $("#browserRegisterPanel").classList.toggle("active", tab === "register");
    setBrowserAuthStatus(tab === "login" ? "使用已注册邮箱和密码登录。" : "填写邮箱并验证验证码后，即可设置账户密码。");
  }
  authTabs.forEach(button => button.addEventListener("click", () => selectAuthTab(button.dataset.authTab)));

  function updatePasswordLoginButton() {
    if (browserPasswordSubmit) browserPasswordSubmit.disabled = !emailLooksValid(browserLoginEmail?.value) || !String(browserLoginPassword?.value || "");
  }
  browserLoginEmail?.addEventListener("input", updatePasswordLoginButton);
  browserLoginPassword?.addEventListener("input", updatePasswordLoginButton);
  browserPasswordForm?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!emailLooksValid(browserLoginEmail?.value) || !browserLoginPassword?.value) {
      setBrowserAuthStatus("请输入有效邮箱和账户密码。", "error");
      return;
    }
    browserPasswordSubmit.disabled = true;
    setBrowserAuthStatus("正在核对账户…");
    try {
      await apiRequest("/api/v1/auth/password/login", {
        method: "POST",
        body: { email: browserLoginEmail.value.trim(), password: browserLoginPassword.value }
      });
      setBrowserAuthStatus("登录成功，正在打开账户…", "success");
      location.reload();
    } catch (error) {
      setBrowserAuthStatus(error.message || "邮箱或密码不正确，请重试。", "error");
      updatePasswordLoginButton();
    }
  });

  browserEmailInput?.addEventListener("input", () => {
    if (sendBrowserEmailCode) sendBrowserEmailCode.disabled = !emailLooksValid(browserEmailInput.value) || sendBrowserEmailCode.dataset.cooldown === "true" || sendBrowserEmailCode.dataset.ready === "false";
  });
  sendBrowserEmailCode?.addEventListener("click", async () => {
    if (!emailLooksValid(browserEmailInput?.value)) {
      setBrowserAuthStatus("请先输入有效的邮箱地址。", "error");
      browserEmailInput?.focus();
      return;
    }
    sendBrowserEmailCode.disabled = true;
    setBrowserAuthStatus("正在发送验证码…");
    try {
      const result = await apiRequest("/api/v1/auth/email/code", { method: "POST", body: { email: browserEmailInput.value.trim() } });
      setBrowserAuthStatus(result.message || "验证码已发送，请查收邮件。", "success");
      let remaining = 60;
      sendBrowserEmailCode.dataset.cooldown = "true";
      sendBrowserEmailCode.textContent = `重新发送 ${remaining}s`;
      const timer = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          window.clearInterval(timer);
          delete sendBrowserEmailCode.dataset.cooldown;
          sendBrowserEmailCode.textContent = "重新发送";
          sendBrowserEmailCode.disabled = !emailLooksValid(browserEmailInput?.value) || sendBrowserEmailCode.dataset.ready === "false";
        } else sendBrowserEmailCode.textContent = `重新发送 ${remaining}s`;
      }, 1000);
    } catch (error) {
      if (isUnsupportedRegistrationEmailError(error)) {
        setBrowserAuthStatus("", "");
        if (unsupportedEmailDialog?.showModal) unsupportedEmailDialog.showModal();
        else unsupportedEmailDialog?.setAttribute("open", "");
      } else {
        setBrowserAuthStatus(error.message || "验证码发送失败，请稍后重试。", "error");
      }
      sendBrowserEmailCode.disabled = !emailLooksValid(browserEmailInput?.value) || sendBrowserEmailCode.dataset.ready === "false";
    }
  });

  const recoveryEmail=$("#recoveryEmail"), recoveryCode=$("#recoveryCode"), recoveryPassword=$("#recoveryPassword"), recoveryPasswordConfirm=$("#recoveryPasswordConfirm"), sendRecoveryCode=$("#sendRecoveryCode"), submitPasswordRecovery=$("#submitPasswordRecovery"), recoveryStatus=$("#passwordRecoveryStatus");
  const setRecoveryStatus=(message,state="")=>{if(!recoveryStatus)return;recoveryStatus.textContent=message;if(state)recoveryStatus.dataset.state=state;else delete recoveryStatus.dataset.state;};
  const updateRecoveryButton=()=>{if(submitPasswordRecovery)submitPasswordRecovery.disabled=!emailLooksValid(recoveryEmail?.value)||!/^\d{6}$/.test(String(recoveryCode?.value||""))||String(recoveryPassword?.value||"").length<8||String(recoveryPassword?.value||"").length>128||String(recoveryPassword?.value||"")!==String(recoveryPasswordConfirm?.value||"");};
  [recoveryEmail,recoveryCode,recoveryPassword,recoveryPasswordConfirm].forEach(input=>input?.addEventListener("input",updateRecoveryButton));
  sendRecoveryCode?.addEventListener("click",async()=>{
    if(sendRecoveryCode.dataset.ready === "false"){setRecoveryStatus("密码找回服务暂不可用，请稍后重试。","error");return;}
    if(!emailLooksValid(recoveryEmail?.value)){setRecoveryStatus("请输入有效的注册邮箱。","error");recoveryEmail?.focus();return;}
    sendRecoveryCode.disabled=true;setRecoveryStatus("正在发送验证码…");
    try{
      const result=await apiRequest("/api/v1/auth/password/reset/code",{method:"POST",body:{email:recoveryEmail.value.trim()}});
      setRecoveryStatus(result.message||"如该邮箱已注册，验证码将发送至邮箱。","success");
      let remaining=60;sendRecoveryCode.dataset.cooldown="true";sendRecoveryCode.textContent=`重新发送 ${remaining}s`;
      const timer=window.setInterval(()=>{remaining-=1;if(remaining<=0){window.clearInterval(timer);delete sendRecoveryCode.dataset.cooldown;sendRecoveryCode.textContent="重新发送验证码";sendRecoveryCode.disabled=sendRecoveryCode.dataset.ready === "false";}else sendRecoveryCode.textContent=`重新发送 ${remaining}s`;},1000);
    }catch(error){setRecoveryStatus(error.message||"验证码发送失败，请稍后重试。","error");sendRecoveryCode.disabled=false;}
  });
  $("#passwordRecoveryForm")?.addEventListener("submit",async event=>{
    event.preventDefault();updateRecoveryButton();if(submitPasswordRecovery?.disabled){setRecoveryStatus("请完整填写邮箱、验证码和两次一致的新密码。","error");return;}
    submitPasswordRecovery.disabled=true;setRecoveryStatus("正在核验验证码并更新密码…");
    try{const result=await apiRequest("/api/v1/auth/password/reset",{method:"POST",body:{email:recoveryEmail.value.trim(),code:recoveryCode.value.trim(),password:recoveryPassword.value,confirmPassword:recoveryPasswordConfirm.value}});setRecoveryStatus(result.message||"密码已更新，请使用新密码登录。","success");$("#browserLoginEmail").value=recoveryEmail.value.trim();showPasswordLoginPage("密码已更新，请使用新密码登录。");}
    catch(error){setRecoveryStatus(error.message||"密码重置未完成，请检查信息后重试。","error");updateRecoveryButton();}
  });

  browserEmailForm?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!agreeTerms?.checked) {
      setBrowserAuthStatus("请先阅读并同意服务条款及域名使用服务条款。", "error");
      updateBrowserRegisterSubmit();
      return;
    }
    const password = String(browserRegisterPassword?.value || "");
    const code = String(browserEmailCode?.value || "").trim();
    if (!emailLooksValid(browserEmailInput?.value) || !/^\d{6}$/.test(code) || password.length < 8 || password.length > 128) {
      setBrowserAuthStatus("请检查邮箱、6 位验证码及密码长度（8–128 位）。", "error");
      return;
    }
    browserEmailSubmit.disabled = true;
    setBrowserAuthStatus("正在验证邮箱并创建账户…");
    try {
      await apiRequest("/api/v1/auth/email/register", {
        method: "POST",
        body: {
          email: browserEmailInput.value.trim(),
          code,
          password,
          inviteCode: String(browserInviteCode?.value || "").trim(),
        }
      });
      setBrowserAuthStatus("注册成功，正在打开账户…", "success");
      location.reload();
    } catch (error) {
      setBrowserAuthStatus(error.message || "注册未完成，请检查信息后重试。", "error");
      updateBrowserRegisterSubmit();
    }
  });

  if (safeW) {
    safely("initialization", () => {
      safeW.ready();
      safeW.expand();
      safeW.setHeaderColor("#ffffff");
      safeW.setBackgroundColor("#f5f7fb");
    });
    safeUser = (safeW.initDataUnsafe && safeW.initDataUnsafe.user) || null;
  }

  const displayName = safeUser
    ? [safeUser.first_name, safeUser.last_name].filter(Boolean).join(" ")
    : "";
  const safeUsername = safeUser && safeUser.username ? `@${safeUser.username}` : "未设置用户名";
  const safeNumericId = safeUser && safeUser.id !== undefined && safeUser.id !== null
    ? String(safeUser.id)
    : "未获取";

  if (safeUser) {
    $("#welcomeName").textContent = displayName || safeUser.username || "欢迎回来";
    $("#homeUserNickname").textContent = displayName || "未设置昵称";
    $("#homeUserUsername").textContent = safeUsername;
    $("#homeUserId").textContent = safeNumericId;
    $("#profileName").textContent = displayName || safeUser.username || "聊天账号用户";
    $("#profileId").textContent = `账号编号：${safeNumericId}`;
    $("#homeMiniappState").textContent = safeW && safeW.initData ? "账户状态正常" : "未登录";
    if (safeUser.photo_url || safeUser.photoUrl) {
      $("#homeUserAvatar").src = safeUser.photo_url || safeUser.photoUrl;
      $("#homeBalanceAvatar").src = safeUser.photo_url || safeUser.photoUrl;
      $("#profileAvatar").src = safeUser.photo_url || safeUser.photoUrl;
    }
    $("#accountSecurityText").textContent = "账户信息仅用于安全登录与服务管理。";
    $("#copyUserId").disabled = safeUser.id === undefined || safeUser.id === null;
  } else {
    $("#welcomeName").textContent = "朋友";
    $("#homeUserNickname").textContent = "尚未获取";
    $("#homeUserUsername").textContent = "未获取";
    $("#homeUserId").textContent = "未获取";
    $("#profileName").textContent = "尚未获取聊天身份";
    $("#profileId").textContent = "请从机器人聊天入口进入小程序";
    $("#boundState").textContent = "等待绑定";
    $("#homeMiniappState").textContent = "未绑定";
  }

  function renderMembership(membership) {
    const ready = Boolean(membership && membership.verified);
    document.body.classList.remove("membership-pending","membership-restricted");
    document.body.classList.toggle("membership-verified",ready);
    $("#membershipCheckMessage").textContent = ready ? "账号状态正常。" : "账户状态暂不可确认。";
    $("#boundState").textContent = ready ? "已认证" : "正常";
    $("#homeMiniappState").textContent = ready ? "已认证" : "正常";
  }

  const hasAccountSession = () => Boolean((safeW && safeW.initData) || browserUser);
  const rechargeDialog=$("#rechargeDialog");
  const rechargeAmount=$("#rechargeAmount");
  const rechargeBalancePreview=$("#rechargeBalancePreview");
  const rechargeSubmit=$("#submitRecharge");
  const rechargePaymentPanel=$("#rechargePaymentPanel");
  const rechargePaymentStatus=$("#rechargePaymentStatus");
  const rechargeQrImage=$("#rechargeQrImage");
  const rechargePaymentAddress=$("#rechargePaymentAddress");
  const rechargePayLink=$("#rechargePayLink");
  const rechargeChannelMessage=$("#rechargeChannelMessage");
  let rechargeMethods={};
  let selectedRechargeMethod="";
  let activeRechargeOrderId="";
  let rechargePollHandle=null;
  function updateRechargeSubmit(){
    const enabled=Boolean(selectedRechargeMethod&&rechargeMethods[selectedRechargeMethod]?.enabled&&!activeRechargeOrderId);
    if(rechargeSubmit){rechargeSubmit.disabled=!enabled;rechargeSubmit.textContent=enabled?"创建支付订单":"请选择可用支付方式";}
  }
  async function loadRechargeMethods(){
    document.querySelectorAll("[data-recharge-state]").forEach(el=>{el.textContent="检测中";});
    try{
      const data=await apiRequest("/api/v1/recharges/methods");
      rechargeMethods=data.methods||{};
      for(const method of ["alipay","usdt","paypal"]){
        const ready=rechargeMethods[method]?.enabled===true;
        const button=document.querySelector(`[data-recharge-method="${method}"]`);
        const state=document.querySelector(`[data-recharge-state="${method}"]`);
        if(button){button.disabled=!ready;button.textContent=ready?(method==="alipay"?"选择支付宝":method==="usdt"?"选择 USDT":"选择 PayPal"):"暂未开放";}
        if(state)state.textContent=ready?"可用":"暂未开放";
      }
      if(!rechargeMethods.alipay?.enabled&&!rechargeMethods.usdt?.enabled&&!rechargeMethods.paypal?.enabled){
        if(rechargeChannelMessage)rechargeChannelMessage.textContent="收款通道尚未完成商户配置，当前不会创建支付订单。";
        selectedRechargeMethod="";
      }else if(rechargeChannelMessage)rechargeChannelMessage.textContent="已核验可用收款通道。只有服务端查单确认到账后才会增加余额。";
    }catch{
      rechargeMethods={};selectedRechargeMethod="";
      if(rechargeChannelMessage)rechargeChannelMessage.textContent="暂时无法核验收款通道，请稍后重试。";
      document.querySelectorAll("[data-recharge-method]").forEach(button=>{button.disabled=true;});
    }
    document.querySelectorAll("[data-recharge-card]").forEach(card=>card.classList.toggle("is-selected",card.dataset.rechargeCard===selectedRechargeMethod));
    updateRechargeSubmit();
  }
  $("#openRechargeEntry")?.addEventListener("click",()=>{
    if(!hasAccountSession()){toast("请先登录后查看账户充值");return;}
    if(rechargeBalancePreview)rechargeBalancePreview.textContent=$("#balance")?.textContent||"暂不可读取";
    if(rechargeDialog?.showModal)rechargeDialog.showModal();
    else if(rechargeDialog)rechargeDialog.setAttribute("open","");
    loadRechargeMethods();
  });
  $("#closeRechargeDialog")?.addEventListener("click",()=>rechargeDialog?.close());
  document.querySelectorAll("[data-recharge-amount]").forEach(button=>button.addEventListener("click",()=>{
    if(!rechargeAmount)return;
    rechargeAmount.value=String(button.dataset.rechargeAmount||"");
    document.querySelectorAll("[data-recharge-amount]").forEach(item=>item.classList.toggle("active",item===button));
  }));
  rechargeAmount?.addEventListener("input",()=>{
    document.querySelectorAll("[data-recharge-amount]").forEach(item=>item.classList.toggle("active",Number(item.dataset.rechargeAmount)===Number(rechargeAmount.value)&&Boolean(rechargeAmount.value)));
  });
  document.querySelectorAll("[data-recharge-method]").forEach(button=>button.addEventListener("click",()=>{
    if(button.disabled||!rechargeMethods[button.dataset.rechargeMethod]?.enabled)return;
    selectedRechargeMethod=button.dataset.rechargeMethod;
    document.querySelectorAll("[data-recharge-card]").forEach(card=>card.classList.toggle("is-selected",card.dataset.rechargeCard===selectedRechargeMethod));
    updateRechargeSubmit();
  }));
  async function refreshRechargeOrder(id){
    const data=await apiRequest("/api/v1/recharges/"+encodeURIComponent(id));
    const order=data.order||{};
    if(order.status==="settled"){
      if(rechargePaymentStatus)rechargePaymentStatus.textContent="充值成功，余额已更新。";
      activeRechargeOrderId="";if(rechargePollHandle){clearInterval(rechargePollHandle);rechargePollHandle=null;}
      updateRechargeSubmit();await loadAccountBalance();return true;
    }
    if(order.status==="review_required"){
      if(rechargePaymentStatus)rechargePaymentStatus.textContent="付款记录需要人工核验，暂未计入余额。";
      activeRechargeOrderId="";if(rechargePollHandle){clearInterval(rechargePollHandle);rechargePollHandle=null;}
      updateRechargeSubmit();return true;
    }
    if(order.status==="failed"){
      if(rechargePaymentStatus)rechargePaymentStatus.textContent="订单未完成或已关闭，请重新创建订单。";
      activeRechargeOrderId="";if(rechargePollHandle){clearInterval(rechargePollHandle);rechargePollHandle=null;}
      updateRechargeSubmit();return true;
    }
    if(rechargePaymentStatus)rechargePaymentStatus.textContent="等待支付确认…请勿重复转账。";
    return false;
  }
  rechargeSubmit?.addEventListener("click",async()=>{
    if(!selectedRechargeMethod||!rechargeMethods[selectedRechargeMethod]?.enabled||activeRechargeOrderId)return;
    const amountUsd=Number(rechargeAmount?.value);
    if(!Number.isFinite(amountUsd)||amountUsd<1||amountUsd>50000){toast("充值金额需在 1 至 50000 USD 之间");return;}
    rechargeSubmit.disabled=true;rechargeSubmit.textContent="正在创建订单…";
    if(rechargePaymentPanel)rechargePaymentPanel.hidden=false;
    if(rechargePaymentStatus)rechargePaymentStatus.textContent="正在创建支付订单…";
    if(rechargeQrImage){rechargeQrImage.hidden=true;rechargeQrImage.removeAttribute("src");}
    if(rechargePaymentAddress){rechargePaymentAddress.hidden=true;rechargePaymentAddress.textContent="";}
    if(rechargePayLink){rechargePayLink.hidden=true;rechargePayLink.removeAttribute("href");}
    try{
      const data=await apiRequest("/api/v1/recharges",{method:"POST",headers:{"Idempotency-Key":crypto.randomUUID()},body:{amountUsd,method:selectedRechargeMethod}});
      const order=data.order||{};activeRechargeOrderId=String(order.id||"");
      if(!activeRechargeOrderId)throw new Error("支付订单未返回编号");
      if(order.qr&&rechargeQrImage){rechargeQrImage.src=order.qr;rechargeQrImage.hidden=false;}
      if(order.paymentAddress&&rechargePaymentAddress){rechargePaymentAddress.hidden=false;rechargePaymentAddress.textContent="网络：TRC20\n收款地址："+order.paymentAddress+"\n付款金额："+String(order.paymentAmountUsdt||order.amountUsd)+" USDT";}
      const payUrl=order.payUrl||order.checkoutUrl;
      if(payUrl&&rechargePayLink){rechargePayLink.href=payUrl;rechargePayLink.hidden=false;}
      if(rechargePaymentStatus)rechargePaymentStatus.textContent="支付订单已创建，等待付款确认。";
      await refreshRechargeOrder(activeRechargeOrderId);
      if(activeRechargeOrderId&&!rechargePollHandle)rechargePollHandle=setInterval(()=>{if(activeRechargeOrderId)refreshRechargeOrder(activeRechargeOrderId).catch(()=>{});},4000);
    }catch(error){
      if(rechargePaymentStatus)rechargePaymentStatus.textContent=error.code==="PAYMENT_CREATE_UNCERTAIN"?"上一笔支付订单创建结果待核实，请勿重复付款，请联系官方客服核对。":(error.message||"支付订单创建失败，请稍后重试。");
      activeRechargeOrderId="";updateRechargeSubmit();
    }
  });
  function activateBrowserUser(user) {
    if (!user || typeof user !== "object") return false;
    browserUser = user;
    const name = String(user.name || user.username || user.email || "网页登录用户");
    $("#welcomeName").textContent = name;
    $("#homeUserNickname").textContent = name;
    $("#homeUserUsername").textContent = user.email || (user.username ? "@" + user.username : "网页登录账户");
    $("#homeUserId").textContent = String(user.id || "已验证");
    $("#profileName").textContent = name;
    $("#profileId").textContent = "安全登录账户";
    $("#homeMiniappState").textContent = "网页登录";
    $("#boundState").textContent = "已登录";
    $("#accountSecurityText").textContent = "网页账户与机器人身份相互独立；权益操作仍需机器人入口核验。";
    $("#copyUserId").disabled = !user.id;
    for (const selector of ["#redeem90", "#redeem180", "#copyInviteCode", "#bindInvite"]) {
      const control = $(selector);
      if (control) control.disabled = true;
    }
    const avatar = String(user.avatarUrl || "");
    if (/^https:\/\/avatars\.githubusercontent\.com\//.test(avatar)) {
      $("#homeUserAvatar").src = avatar;
      $("#homeBalanceAvatar").src = avatar;
      $("#profileAvatar").src = avatar;
    }
    const logout = $("#logoutBrowserAccount");
    if (logout) logout.hidden = false;
    document.body.classList.add("browser-authenticated");
    return true;
  }

  async function loadAccountBalance() {
    const balance=$("#balance"), state=$("#accountState");
    if(!hasAccountSession()){balance.textContent="登录后可查看";state.textContent="登录后即可查看账户信息";return;}
    state.textContent="正在加载账户信息…";
    try {
      const data=await apiRequest("/api/v1/account/balance");
      const balances=Array.isArray(data.walletBalances)?data.walletBalances:[];
      balance.textContent=balances.length?balances.map(x=>Number(x.amount).toFixed(2)+" "+x.currency).join(" / "):"0.00";
      state.textContent="账户状态正常";$("#homePoints").textContent=String(data.points||0);$("#homeCredits").textContent=String(data.claimCredits||0);$("#homeDomainCount").textContent=String(data.domainCount||0);

    } catch(error) { balance.textContent="暂不可读取";state.textContent="查询服务暂不可用，请稍后重试"; }
  }
  let inviteCode="";
  async function loadBenefits() {
    const status=$("#benefitsStatus");if(!hasAccountSession()){status.textContent="登录后读取积分、领取资格和邀请奖励。";return;}
    status.textContent="正在加载权益信息…";
    try {const [account,invites]=await Promise.all([apiRequest("/api/v1/account/overview"),apiRequest("/api/v1/invites")]);$("#myPoints").textContent=String(account.points||0);$("#myClaimCredits").textContent=String(account.claimCredits||0)+" 次";$("#myInviteCount").textContent=String(invites.qualified||0)+" 人";inviteCode=String(invites.code||"");$("#myInviteProgress").textContent="有效邀请 "+Number(invites.qualified||0)+" 人；5 人解锁下线消费 5% 返现，10 / 15 / 20 人分别额外奖励 2 / 4 / 6 次领取资格。";status.textContent=browserUser?"群成员权益需通过机器人入口核验。":"权益信息已更新。";}catch(error){status.textContent=error.message||"权益信息暂不可用，可点击刷新重试。";}
  }
  async function loadMyAssets(){
    const status=$("#myAssetsStatus"),targets=[["#myDomainsSummary","登录后读取"],["#myServersSummary","登录后读取"],["#myOrdersSummary","登录后读取"]];
    if(!status)return;
    if(!hasAccountSession()){for(const [selector,value] of targets){const el=$(selector);if(el)el.textContent=value;}status.textContent="登录后读取本人名下的域名、服务器和订单。";return;}
    status.textContent="正在同步当前账户资产…";
    const results=await Promise.allSettled([apiRequest("/api/v1/domains"),apiRequest("/api/v1/servers"),apiRequest("/api/v1/orders")]);
    const specs=[["#myDomainsSummary","domains"],["#myServersSummary","items"],["#myOrdersSummary","orders"]];
    let failed=0;
    specs.forEach(([selector,key],index)=>{const el=$(selector),result=results[index];if(!el)return;if(result.status==="fulfilled"&&Array.isArray(result.value?.[key]))el.textContent=String(result.value[key].length);else{el.textContent="暂不可用";failed++;}});
    status.textContent=failed?"部分资产暂不可用；请刷新重试，未读取的数据不会用估算值代替。":"已同步当前账户的真实资产记录。";
  }
  async function loadEmailBinding(){
    const status=$("#emailBindingStatus"),hint=$("#emailBindingHint"),list=$("#emailDeliveryList");
    if(!status||!list)return;
    const openButton=$("#openEmailBindingDialog");
    if(!hasAccountSession()){if(openButton)openButton.disabled=true;status.textContent="未登录";hint.textContent="通过 SafeW 身份进入后，可绑定接收服务提醒的邮箱。";list.replaceChildren();list.append(document.createTextNode("登录后读取通知投递记录。"));return;}
    if(openButton)openButton.disabled=false;
    status.textContent="正在读取";hint.textContent="正在核对当前账户的邮箱验证状态。";
    try{
      const data=await apiRequest("/api/v1/account/email");
      status.textContent=data.verified?"已验证":"未绑定";
      hint.textContent=data.verified?"当前验证邮箱："+String(data.emailMasked||"")+"。服务通知将发送至该地址。":"尚未绑定验证邮箱；未验证前不会向 SafeW 用户编号发送邮件。";
      list.replaceChildren();
      const records=Array.isArray(data.deliveries)?data.deliveries:[];
      if(!records.length){const empty=document.createElement("p");empty.textContent="暂无通知投递记录。";list.append(empty);return;}
      const labels={email_binding:"邮箱验证",purchase:"购买成功",expiry:"域名到期提醒",domainUpdate:"DNS 更新",system:"监控/系统通知"};
      const statuses={accepted:"已提交发送队列（未确认最终送达）",pending:"发送处理中",failed:"发送失败",skipped:"未发送：尚未绑定验证邮箱"};
      const reasons={EMAIL_TRANSPORT_UNAVAILABLE:"发送服务暂不可用",EMAIL_PROVIDER_REQUEST_FAILED:"发送服务暂未接受请求",MAIL_SEND_NOT_CONFIRMED:"发送服务未确认接收",VERIFIED_EMAIL_NOT_BOUND:"尚未绑定验证邮箱",EMAIL_DELIVERY_FAILED:"发送暂未成功"};
      for(const record of records){
        const row=document.createElement("div");row.className="email-delivery-row";
        const main=document.createElement("div");main.className="email-delivery-row-main";
        const title=document.createElement("strong");title.textContent=labels[record.variant]||"服务通知";
        const meta=document.createElement("small");meta.textContent=[record.subject||"",record.recipient||"",record.createdAt?new Date(record.createdAt).toLocaleString():""].filter(Boolean).join(" · ");
        const state=document.createElement("small");state.className="email-delivery-row-status";state.textContent=statuses[record.status]||"状态待确认";
        if(record.reason){const reason=document.createElement("small");reason.textContent="原因："+(reasons[record.reason]||"暂未成功提交");main.append(reason);}
        main.append(title,meta,state);row.append(main);
        if(["failed","skipped"].includes(record.status)&&data.verified){
          const retry=document.createElement("button");retry.type="button";retry.textContent="重试";retry.dataset.retryDelivery=String(record.id);row.append(retry);
        }
        list.append(row);
      }
    }catch(error){status.textContent="暂不可用";hint.textContent=error.message||"邮箱状态读取失败，请稍后重试。";list.replaceChildren();const empty=document.createElement("p");empty.textContent="投递记录暂不可用。";list.append(empty);}
  }
  $("#refreshEmailBinding")?.addEventListener("click",loadEmailBinding);
  $("#openEmailBindingDialog")?.addEventListener("click",()=>{const dialog=$("#emailBindingDialog");if(!hasAccountSession()){const feedback=$("#emailBindingFeedback");if(feedback)feedback.textContent="请先通过 SafeW 身份进入账户。";return;}if(dialog&&!dialog.open)dialog.showModal();});
  $("#closeEmailBindingDialog")?.addEventListener("click",()=>$("#emailBindingDialog")?.close());
  $("#emailBindingDialog")?.addEventListener("click",event=>{if(event.target===$("#emailBindingDialog"))$("#emailBindingDialog").close();});
  $("#sendEmailBindingCode")?.addEventListener("click",async()=>{
    const email=$("#emailBindingAddress")?.value.trim()||"",feedback=$("#emailBindingFeedback"),button=$("#sendEmailBindingCode");
    if(button){button.disabled=true;button.textContent="发送中…";}
    if(feedback)feedback.textContent="正在提交验证码请求…";
    try{const result=await apiRequest("/api/v1/account/email/bind-code",{method:"POST",body:{email}});if(feedback)feedback.textContent=result.alreadyVerified?"该邮箱已完成验证。":"验证码已提交发送队列，请在 10 分钟内完成验证。";}
    catch(error){if(feedback)feedback.textContent=error.message||"验证码发送失败，请稍后重试。";}
    finally{if(button){button.disabled=false;button.textContent="发送验证码";}}
  });
  $("#verifyEmailBindingCode")?.addEventListener("click",async()=>{
    const email=$("#emailBindingAddress")?.value.trim()||"",code=$("#emailBindingCode")?.value.trim()||"",feedback=$("#emailBindingFeedback"),button=$("#verifyEmailBindingCode");
    if(button){button.disabled=true;button.textContent="验证中…";}
    if(feedback)feedback.textContent="正在验证邮箱…";
    try{await apiRequest("/api/v1/account/email/verify",{method:"POST",body:{email,code}});if(feedback)feedback.textContent="邮箱验证成功。";await loadEmailBinding();$("#emailBindingDialog")?.close();}
    catch(error){if(feedback)feedback.textContent=error.message||"验证失败，请检查验证码。";}
    finally{if(button){button.disabled=false;button.textContent="验证并绑定";}}
  });
  $("#emailDeliveryList")?.addEventListener("click",async event=>{
    const button=event.target.closest("[data-retry-delivery]");if(!button)return;
    button.disabled=true;button.textContent="重试中…";
    try{await apiRequest("/api/v1/account/email/deliveries/"+encodeURIComponent(button.dataset.retryDelivery)+"/retry",{method:"POST",body:{}});await loadEmailBinding();}
    catch(error){button.disabled=false;button.textContent="重试";const hint=$("#emailBindingHint");if(hint)hint.textContent=error.message||"通知重试失败，请稍后再试。";}
  });
  $("#refreshMyAssets")?.addEventListener("click",loadMyAssets);
  $("#refreshBenefits")?.addEventListener("click",loadBenefits);
  async function redeemPoints(days,button){button.disabled=true;const old=button.textContent;button.textContent="兑换中…";$("#benefitsStatus").textContent="正在提交积分兑换…";try{const result=await apiRequest("/api/v1/points/redeem",{method:"POST",headers:{"Idempotency-Key":window.crypto.randomUUID()},body:{days}});$("#benefitsStatus").textContent="兑换成功，已增加 1 次 "+days+" 天领取资格。";toast("积分兑换成功");await loadBenefits();await loadAccountBalance();}catch(error){$("#benefitsStatus").textContent=error.message||"兑换未完成";}finally{button.disabled=false;button.textContent=old;}}
  $("#redeem90")?.addEventListener("click",e=>redeemPoints(90,e.currentTarget));
  $("#redeem180")?.addEventListener("click",e=>redeemPoints(180,e.currentTarget));
  $("#copyInviteCode")?.addEventListener("click",async()=>{if(!inviteCode){await loadBenefits();}if(!inviteCode){toast("暂时无法读取邀请编号");return;}try{await navigator.clipboard.writeText(inviteCode);toast("邀请编号已复制");}catch{toast("复制失败，请稍后重试");}});
  async function openOfficialGroup(event){event?.preventDefault?.();let url="";try{const config=await apiRequest("/api/v1/public/config");url=String(config.officialGroupUrl||"").trim();if(!/^https:\/\/sfw\.bar\/(?:\+[A-Za-z0-9_-]+|DNSJLQ)$/i.test(url)){toast("打开失败，请稍后重试");return;}if(safeW&&typeof safeW.openSafeWLink==="function"){try{const result=safeW.openSafeWLink(url);if(result&&typeof result.then==="function")await result;return;}catch(error){notifySdkError("group navigation",error);}}try{await navigator.clipboard.writeText(url);toast("群链接已复制");}catch{toast("打开失败，请稍后重试");}}catch(error){notifySdkError("group navigation",error);toast("打开失败，请稍后重试");}}
  $("#officialCheckinLink")?.addEventListener("click",openOfficialGroup);
  
  $("#bindInvite")?.addEventListener("click",async()=>{const button=$("#bindInvite"),code=$("#inviteBindCode").value.trim();if(!/^\d{4,20}$/.test(code)){$("#benefitsStatus").textContent="邀请编号需为 4–20 位数字。";return;}button.disabled=true;button.textContent="绑定中…";try{const result=await apiRequest("/api/v1/invites/bind",{method:"POST",body:{code}});$("#benefitsStatus").textContent=result.binding?.status==="risk_review"?"邀请关系已记录，因风控规则进入人工复核。":"邀请关系已永久绑定；完成群内签到后计入有效邀请。";$("#inviteBindCode").value="";}catch(error){$("#benefitsStatus").textContent=error.message||"邀请绑定失败。";}finally{button.disabled=false;button.textContent="绑定邀请关系";}});
  async function runMembershipCheck() {
    if (browserUser) {
      $("#membershipCheckMessage").textContent = "网页登录已完成；群成员权益需通过机器人入口核验。";
      $("#boundState").textContent = "已登录";
      return;
    }
    if (!safeW || !safeW.initData) {
      $("#membershipCheckMessage").textContent = "请登录后查看账户信息。";
      return;
    }
    $("#retryMembershipCheck").disabled = true;
    $("#membershipCheckMessage").textContent = "正在确认账户状态…";
    try {
      const data = await apiRequest("/api/safew/auth", { method: "POST", body: { initData: safeW.initData } });
      if (!data.authenticated) throw new Error(data.message || "身份验证失败");
      renderMembership(data.membership);
      $("#accountState").textContent = "账户状态正常";
      $("#accountSecurityText").textContent = "账户状态正常。";
      $("#boundState").textContent = "已绑定并登录";
      $("#homeMiniappState").textContent = data.membership && data.membership.verified ? "已认证" : "正常";
      if (data.user && data.user.name) $("#profileName").textContent = data.user.name;
    } catch (error) {
      document.body.classList.remove("membership-pending", "membership-restricted");
      $("#membershipCheckMessage").textContent = "账户状态暂不可确认，请稍后重试。";
      $("#accountState").textContent = "账户信息暂不可用，请稍后重试";
    } finally {
      $("#retryMembershipCheck").disabled = false;
    }
  }
  $("#retryMembershipCheck").addEventListener("click", runMembershipCheck);
  if (safeW && safeW.initData) {
    // Account ledgers load independently; group checks gate only entitlement operations.
    loadAccountBalance();
    loadBenefits();
    loadMyAssets();
    loadEmailBinding();
    runMembershipCheck();
    window.setInterval(runMembershipCheck, 60000);
  } else {
    document.body.classList.remove("membership-pending", "membership-restricted");
    $("#membershipCheckMessage").textContent = "请登录后查看账户信息。";
    loadAccountBalance();
  }


  $("#refreshHomeNotices")?.addEventListener("click", async () => {
    const target = $("#homeNoticeList");
    target.innerHTML = '<div class="empty-card"><b>正在刷新提醒…</b></div>';
    try {
      const data = await apiRequest("/api/v1/notifications");
      const items = Array.isArray(data.notifications) ? data.notifications : Array.isArray(data.items) ? data.items : [];
      target.replaceChildren();
      if (!items.length) { const empty=document.createElement("div"); empty.className="empty-card"; empty.textContent="暂无消息"; target.append(empty); }
      for (const item of items) { const card=document.createElement("div"); card.className="commerce-status"; const title=document.createElement("b"); title.textContent=item.title || item.type || "服务提醒"; const detail=document.createElement("p"); detail.textContent=item.message || item.text || item.status || "状态已更新"; card.append(title,detail); target.append(card); }
    } catch (error) { target.replaceChildren(); const empty=document.createElement("div"); empty.className="empty-card"; const message=document.createElement("p"); message.textContent=error.message || "服务暂时不可用"; const retry=document.createElement("button"); retry.type="button"; retry.textContent="重试"; retry.addEventListener("click",()=>$("#refreshHomeNotices").click()); empty.append("提醒暂不可用",message,retry); target.append(empty); }
  });
  $("#openSupportTicket")?.addEventListener("click",()=>toast("请通过官方交流群联系平台客服"));

  $("#refreshHomeNotices")?.click();
  $("#copyUserId").addEventListener("click", async () => {
    const userId = safeUser?.id ?? browserUser?.id;
    if (userId === undefined || userId === null) return;
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        throw new Error("当前环境暂不支持复制");
      }
      await navigator.clipboard.writeText(String(userId));
      toast("账号编号已复制");
    } catch (error) {
      console.warn("Copying the 聊天账号编号 failed", error);
      toast("当前环境暂不支持复制账号编号");
    }
  });
  $("#logoutBrowserAccount")?.addEventListener("click", async () => {
    try {
      await apiRequest("/api/v1/auth/logout", { method: "POST" });
      location.reload();
    } catch (error) {
      toast(error.message || "退出登录失败，请稍后重试。");
    }
  });

  const requestedPage = window.location.hash.slice(1);
  const initialPage = pages.includes(requestedPage) ? (requestedPage === "records" ? "domains" : requestedPage) : "home";
  const navigationStack = [initialPage];
  // The old #records route remains valid, but DNS management now lives inside Domains.
  const legacyDnsPage=document.getElementById("page-records"),domainsPage=document.getElementById("page-domains");
  if(legacyDnsPage&&domainsPage&&!document.getElementById("domainDnsRecordsPanel")){
    const dnsPanel=document.createElement("section");dnsPanel.id="domainDnsRecordsPanel";dnsPanel.className="domain-dns-panel";
    while(legacyDnsPage.firstChild)dnsPanel.append(legacyDnsPage.firstChild);
    domainsPage.append(dnsPanel);
    legacyDnsPage.innerHTML='<p class="sr-only">解析管理已合并至域名页面。</p>';
  }

  function updateBackButton() {
    if (!backButton) return;
    safely("back button", () => {
      if (navigationStack.length > 1) {
        backButton.show();
      } else {
        backButton.hide();
      }
    });
  }

  function renderPage(page) {
    document.querySelectorAll(".page").forEach((element) => {
      const active = element.id === `page-${page}`;
      element.classList.toggle("active", active);
      element.setAttribute("aria-hidden", String(!active));
    });
    document.querySelectorAll(".tab").forEach((button) => {
      const active = button.dataset.tab === page;
      button.classList.toggle("active", active);
      if (active) {
        button.setAttribute("aria-current", "page");
      } else {
        button.removeAttribute("aria-current");
      }
    });
    updateBackButton();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function showTab(page) {
    const legacyDns=page==="records";
    if(legacyDns)page="domains";
    if (!pages.includes(page)) return;
    if(page===navigationStack[navigationStack.length-1]){
      if(legacyDns){document.getElementById("domainDnsRecordsPanel")?.scrollIntoView({behavior:"smooth",block:"start"});if(recordDomainInput&&recordDomainInput.value.trim())$("#refreshRecords")?.click();}
      return;
    }
    navigationStack.push(page);
    window.history.pushState({ qtdnsPage: page }, "", "#"+page);
    renderPage(page);
    if (page === "domains") loadDomains();
    if (page === "orders") loadOrders();
    if (page === "servers") loadServerConsole($("#serversContent"));
    if (page === "storage") loadStorageConsole($("#storageContent"));
    if (page === "service") window.scrollTo({top:0,behavior:"instant"});
    if (page === "me") { loadBenefits(); loadMyAssets(); loadEmailBinding(); }
    if(legacyDns){requestAnimationFrame(()=>{document.getElementById("domainDnsRecordsPanel")?.scrollIntoView({behavior:"smooth",block:"start"});if(recordDomainInput&&recordDomainInput.value.trim())$("#refreshRecords")?.click();});}
  }

  function goBack() {
    if (navigationStack.length > 1) window.history.back();
  }

  document.querySelectorAll("[data-tab]").forEach((button) => {
    button.addEventListener("click", () => showTab(button.dataset.tab));
  });
  document.querySelectorAll("[data-go]").forEach((button) => {
    button.addEventListener("click", () => showTab(button.dataset.go));
  });
  document.querySelectorAll("[data-back]").forEach(button=>button.addEventListener("click",goBack));
  document.querySelectorAll("[data-service]").forEach(button=>button.addEventListener("click",()=>openService(button.dataset.service)));

  window.addEventListener("popstate", (event) => {
    let target = event.state && event.state.qtdnsPage;
    const legacyDns=target==="records";
    if(legacyDns)target="domains";
    if (pages.includes(target)) {
      const targetIndex = navigationStack.lastIndexOf(target);
      if (targetIndex >= 0) {
        navigationStack.splice(targetIndex + 1);
      } else {
        navigationStack.push(target);
      }
      renderPage(target);
      if(legacyDns)requestAnimationFrame(()=>document.getElementById("domainDnsRecordsPanel")?.scrollIntoView({behavior:"smooth",block:"start"}));
      return;
    }

    if (navigationStack.length > 1) navigationStack.pop();
    renderPage(navigationStack[navigationStack.length - 1] || "home");
  });

  if (backButton) safely("back button listener", () => backButton.onClick(goBack));
  renderPage(initialPage);
  if(requestedPage==="records")requestAnimationFrame(()=>document.getElementById("domainDnsRecordsPanel")?.scrollIntoView({behavior:"smooth",block:"start"}));
  if(new URLSearchParams(window.location.search).has("gift"))openService("gift");
  requestAnimationFrame(() => setTimeout(() => $("#launch")?.classList.add("hide"), 120));

  const normalizeDomain = (value) => {
    const raw = value.trim().replace(/\.$/, "");
    let domain = raw;
    try { if(/[\u0080-\uFFFF]/.test(raw)) domain = new URL("http://" + raw).hostname.toLowerCase(); else domain = raw.toLowerCase(); } catch { return ""; }
    const labels = domain.split(".");
    if (
      labels.length < 2 ||
      domain.length > 253 ||
      labels.some((label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)) ||
      labels[labels.length - 1].length < 2
    ) {
      return "";
    }
    return domain;
  };


  const serviceDefinitions={
    subdomains:{title:"免费二级域名",description:"选择开放基础池，实时校验前缀并查看领取记录。",kind:"subdomains"},
    purchase:{title:"域名购买",description:"搜索域名、选择后缀并查看服务报价。",kind:"purchase"},
    transfer:{title:"域名转入",description:"填写域名和转移码，提交申请并查询进度。",kind:"transfer"},
    gift:{title:"域名赠送",description:"站内好友过户、正式域名转出与好友领取链接。",kind:"gift"},
        points:{title:"积分商城",description:"查看积分、签到方式、兑换和奖励记录。",kind:"points"},
    dns:{title:"DNS 解析查询",description:"输入本人域名，查询解析记录与当前状态。",kind:"dns"},
    ssl:{title:"SSL 证书",description:"管理本人域名的证书状态、到期提醒与续期记录。",page:"ssl"},
    sites:{title:"静态站点",description:"选择站点方案、绑定本人域名并查看部署状态。",page:"sites"},
    storage:{title:"对象存储",description:"查看可用存储套餐、空间用量、域名绑定与续费。",page:"storage"},
    servers:{title:"云服务器",description:"查看可用规格、实例状态与可用管理能力。",page:"servers"},
    monitoring:{title:"监控告警",description:"管理域名、解析、证书与站点的巡检提醒。",page:"monitoring"},
    ai:{title:"QT AI",description:"使用晴天智能，查看 AI 算力与真实用量记录。",page:"ai"}
  };
  function serviceNode(tag,attrs={},textValue=""){const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs))if(k==="class")n.className=v;else n.setAttribute(k,v);if(textValue)n.textContent=textValue;return n;}
  function formatResourceBytes(value){const n=Math.max(0,Number(value)||0);if(n>=1099511627776)return (n/1099511627776).toFixed(2)+" TB";if(n>=1073741824)return (n/1073741824).toFixed(2)+" GB";if(n>=1048576)return (n/1048576).toFixed(2)+" MB";return n.toLocaleString()+" B";}
  function resourceCard(title,description,meta=""){const card=serviceNode("article",{class:"resource-card"});card.append(serviceNode("b",{class:"resource-card-title"},title),serviceNode("p",{class:"resource-card-description"},description));if(meta)card.append(serviceNode("small",{class:"resource-card-meta"},meta));return card;}
  async function loadStorageConsole(root){
    if(!root)return;
    root.replaceChildren();
    root.innerHTML='<div class="resource-console storage-console"><section class="resource-overview"><div><span class="eyebrow">QT DNS · 晴天对象存储</span><h2>晴天对象存储</h2><p id="storageConsoleStatus">正在同步空间资产…</p></div><span class="resource-status" id="storageFeatureState">读取中</span></section><section class="storage-metrics" id="storageMetrics"></section><section class="storage-product-intro"><div class="storage-intro-heading"><span class="eyebrow">QT DNS · STORAGE</span><h3>让文件管理更简单</h3><p>以本人空间为中心管理对象文件。实际开放能力、规格与费用以当前服务状态及已核实目录为准。</p></div><div class="storage-capability-grid"><article><b>私有访问</b><p>文件默认私有，需通过本人登录态访问。</p></article><article><b>对象管理</b><p>支持文件上传、列表、读取与删除，受服务开关和空间配额控制。</p></article><article><b>自定义域名</b><p>提供验证流程入口；实际绑定能力以验证结果和开放状态为准。</p></article><article><b>公开分发与防盗链</b><p>公开外链、全球分发与防盗链策略暂未开放，不会默认公开你的文件。</p></article></div></section><section class="resource-section storage-catalog-section"><div class="section-title"><h2>商品目录</h2><span>USD · 仅展示已核实规格</span></div><div class="resource-grid" id="storageProductList"><article class="resource-card"><b>正在读取商品目录…</b><p>不会展示未经核实的套餐或价格。</p></article></div><dialog class="storage-product-dialog" id="storageProductDialog"><div class="storage-dialog-head"><div><span class="eyebrow">商品详情</span><h3 id="storageProductDialogTitle">存储商品</h3></div><button type="button" class="resource-action" id="closeStorageProductDialog" aria-label="关闭详情">关闭</button></div><div id="storageProductDialogBody"></div></dialog></section><section class="resource-section"><div class="section-title"><h2>我的存储空间</h2><button type="button" class="text-button" id="refreshStorageConsole">刷新</button></div><div class="resource-list" id="storageSpaceList"></div></section><details class="storage-rules"><summary>使用规则与安全说明</summary><div class="storage-rules-body"><p>免费配额尚未开放；实际容量和上传限制只以已核实的服务状态为准。</p><p>文件仅允许本人通过已验证身份读取；空间到期或达到配额后，写入会暂停。</p><p>禁止存放违法违规内容、恶意程序及侵犯他人权益的文件。</p><p>官方客服：qingtian_boss</p></div></details></div>';
    const status=root.querySelector("#storageConsoleStatus"),feature=root.querySelector("#storageFeatureState"),metrics=root.querySelector("#storageMetrics"),spacesRoot=root.querySelector("#storageSpaceList");
    const storageRequest=async(path,options={})=>{const headers={Accept:"application/json"};if(clientDeviceId)headers["X-Device-Id"]=clientDeviceId;if(safeW&&safeW.initData)headers["X-SafeW-Init-Data"]=safeW.initData;const response=await fetch(apiBase+path,{...options,headers:{...headers,...(options.headers||{})}});if(!response.ok){let d={};try{d=await response.json();}catch{}throw new Error(d.message||"操作暂时无法完成，请稍后重试。");}return response;};
    const load=async()=>{status.textContent="正在同步空间与用量…";spacesRoot.replaceChildren();metrics.replaceChildren();try{const [catalog,owned]=await Promise.all([apiRequest("/api/v1/storage/plans"),apiRequest("/api/v1/storage")]);const f=catalog.features||{},canPurchase=f.objectStorage&&f.billing&&f.catalogReady&&f.billingReady,items=Array.isArray(owned.items)?owned.items:[];const plans=Array.isArray(catalog.plans)?catalog.plans:[],plansRoot=root.querySelector("#storageProductList"),productDialog=root.querySelector("#storageProductDialog"),productDialogTitle=root.querySelector("#storageProductDialogTitle"),productDialogBody=root.querySelector("#storageProductDialogBody");plansRoot.replaceChildren();const freeCard=serviceNode("article",{class:"resource-card storage-free-card"});freeCard.append(serviceNode("span",{class:"storage-product-state"},"免费体验配额 · 暂未开放"),serviceNode("b",{class:"resource-card-title"},"基础体验额度参考"),serviceNode("p",{class:"resource-card-description"},"基础额度及免费开通条件尚待生产环境核实，当前不承诺可立即领取。"));const freeDetails=serviceNode("button",{type:"button",class:"resource-action"},"查看体验规则");freeDetails.addEventListener("click",()=>{productDialogTitle.textContent="免费体验额度说明";productDialogBody.replaceChildren(serviceNode("p",{class:"storage-dialog-note"},"当前没有已核实的免费配额规则，不会把默认值当作已开通权益。"),serviceNode("p",{class:"storage-dialog-note"},"在正式开放前，不视为已开通权益，也不会创建订单或产生扣款。"),serviceNode("p",{class:"storage-dialog-note"},"如需了解开放进度，请联系官方客服 qingtian_boss。"));productDialog.showModal();});freeCard.append(freeDetails);plansRoot.append(freeCard);if(!plans.length){const empty=serviceNode("article",{class:"resource-card storage-catalog-empty"});empty.append(serviceNode("b",{class:"resource-card-title"},"暂无已核实的可售商品"),serviceNode("p",{class:"resource-card-description"},catalog.reason==="NO_VERIFIED_USD_PRODUCTS"?"当前没有返回完整 USD 价格与规格的商品。待真实目录接通后，这里会展示容量、月度流量、周期和单价。":"商品目录暂未接通或暂不可用；不展示虚构套餐和价格。"),serviceNode("span",{class:"storage-product-state"},"暂未开放 · 敬请期待"));plansRoot.append(empty);}for(const plan of plans){const card=serviceNode("article",{class:"resource-card storage-product-card"}),price=plan.price&&plan.price.currency==="USD"&&plan.price.amount?("$"+plan.price.amount+(plan.price.period?" / "+plan.price.period:"")):"价格待核实";card.append(serviceNode("span",{class:"storage-product-state"},plan.available?"已开放规格":"暂未开放"),serviceNode("b",{class:"resource-card-title"},String(plan.name||plan.id)),serviceNode("p",{class:"resource-card-description"},String(plan.description||"商品介绍以已核实规格为准。")));const spec=[plan.capacity?("容量 "+(typeof plan.capacity==="string"?plan.capacity:JSON.stringify(plan.capacity))):"",plan.traffic?("月度流量 "+(typeof plan.traffic==="string"?plan.traffic:JSON.stringify(plan.traffic))):"",plan.price?.period?"周期 "+plan.price.period:""].filter(Boolean).join(" · ");card.append(serviceNode("p",{class:"resource-card-meta"},spec||"规格信息待补充"),serviceNode("b",{class:"storage-product-price"},price));const showPlanDetails=()=>{productDialogTitle.textContent=String(plan.name||plan.id);productDialogBody.replaceChildren();const fields=[["套餐容量",plan.capacity],["月度流量",plan.traffic],["价格",plan.price?.amount&&plan.price?.currency==="USD"?"$"+plan.price.amount+" USD":null],["计费周期",plan.price?.period],["单文件限制",(plan.singleFileMaxBytes??f.maxUploadBytes)?formatResourceBytes(plan.singleFileMaxBytes??f.maxUploadBytes):null],["请求次数说明",plan.requestLimits],["自定义域名",plan.customDomain],["数据安全与备份",plan.backup],["超额处理规则",plan.overage],["退款与续费说明",plan.refundPolicy],["适用区域",plan.region],["库存状态",plan.stock]];for(const [label,value] of fields){if(value===null||value===undefined||value==="")continue;const row=serviceNode("div",{class:"storage-detail-row"});row.append(serviceNode("small",{},label),serviceNode("b",{},typeof value==="object"?JSON.stringify(value):String(value)));productDialogBody.append(row);}if(Array.isArray(plan.features)&&plan.features.length)productDialogBody.append(serviceNode("p",{class:"resource-card-meta"},"产品能力："+plan.features.join("、")));productDialogBody.append(serviceNode("p",{class:"storage-dialog-note"},"未返回的规格参数不作推测，待真实目录提供后补充。"),serviceNode("p",{class:"storage-dialog-note"},"商品交易暂未开放；开放时间与完整规则以本页面公告为准。需要咨询请联系官方客服 qingtian_boss。"));productDialog.showModal();};detail.addEventListener("click",showPlanDetails);card.tabIndex=0;card.setAttribute("role","button");card.setAttribute("aria-label","查看商品详情："+String(plan.name||plan.id));card.addEventListener("click",showPlanDetails);card.addEventListener("keydown",event=>{if(event.target===card&&(event.key==="Enter"||event.key===" ")){event.preventDefault();showPlanDetails();}});plansRoot.append(card);}root.querySelector("#closeStorageProductDialog").addEventListener("click",()=>productDialog.close());feature.textContent=f.objectStorage?"服务已启用":"服务暂未启用";feature.classList.toggle("is-enabled",Boolean(f.objectStorage));const used=items.reduce((n,x)=>n+Number(x.usedBytes||0),0),quota=items.reduce((n,x)=>n+Number(x.quotaBytes||0),0),traffic=items.reduce((n,x)=>n+Number(x.trafficUsedBytes||0),0),files=items.reduce((n,x)=>n+Number(x.objectCount||0),0);const cards=[["已开通空间",String(items.length)+" 个"],["已用容量",quota>0?formatResourceBytes(used)+" / "+formatResourceBytes(quota):"配额信息暂未返回"],["累计流量",formatResourceBytes(traffic)],["文件数量",String(files)+" 个"]];for(const [label,value] of cards){const card=serviceNode("article",{class:"storage-metric"});card.append(serviceNode("small",{},label),serviceNode("b",{},value));metrics.append(card);}if(!items.length)spacesRoot.append(resourceCard("暂无存储空间","空间开通后，可在这里上传、管理和下载私有文件。"));for(const item of items){const card=serviceNode("article",{class:"resource-card storage-space-card"}),heading=serviceNode("div",{class:"storage-space-heading"});heading.append(serviceNode("b",{class:"resource-card-title"},String(item.name||"晴天对象存储")),serviceNode("span",{class:"resource-status"},String(item.status||"待启用")));card.append(heading);const cap=Number(item.quotaBytes||0),usedNow=Number(item.usedBytes||0),pct=cap>0?Math.min(100,Math.round(usedNow/cap*100)):0;card.append(serviceNode("p",{class:"resource-card-description"},"容量 "+formatResourceBytes(usedNow)+" / "+(cap>0?formatResourceBytes(cap):"配额暂未返回")+" · 流量 "+formatResourceBytes(item.trafficUsedBytes||0)));const progress=serviceNode("div",{class:"storage-progress","role":"progressbar","aria-valuenow":String(pct),"aria-valuemin":"0","aria-valuemax":"100"}),bar=serviceNode("i");bar.style.width=pct+"%";progress.append(bar);card.append(progress);const selectedKeys=new Set(),toolbar=serviceNode("div",{class:"storage-file-toolbar"}),search=serviceNode("input",{type:"search",placeholder:"搜索文件名称","aria-label":"搜索文件"}),refresh=serviceNode("button",{type:"button",class:"resource-action"},"刷新文件"),batchDelete=serviceNode("button",{type:"button",class:"resource-action"},"批量删除"),upload=serviceNode("label",{class:"resource-action storage-upload-label"},"选择或拖入文件"),file=serviceNode("input",{type:"file","aria-label":"选择上传文件"});file.hidden=true;file.multiple=true;batchDelete.disabled=true;upload.append(file);toolbar.append(search,refresh,batchDelete,upload);card.append(toolbar);const list=serviceNode("div",{class:"storage-file-list"}),state=serviceNode("p",{class:"resource-card-meta storage-file-state",role:"status","aria-live":"polite"},"正在读取文件列表…");card.append(list,state);const loadFiles=async()=>{list.replaceChildren();selectedKeys.clear();batchDelete.disabled=true;state.dataset.state="loading";state.textContent="正在读取文件列表…";try{const q=new URLSearchParams({limit:"100",q:search.value.trim()});const data=await apiRequest("/api/v1/storage/"+encodeURIComponent(item.id)+"/objects?"+q.toString());for(const obj of data.objects||[]){const row=serviceNode("div",{class:"storage-file-row"}),pick=serviceNode("input",{type:"checkbox","aria-label":"选择文件"});pick.addEventListener("change",()=>{if(pick.checked)selectedKeys.add(obj.key);else selectedKeys.delete(obj.key);batchDelete.disabled=!selectedKeys.size;});const name=serviceNode("span",{class:"storage-file-name"},String(obj.key||"")),size=serviceNode("small",{},formatResourceBytes(obj.size||0)),download=serviceNode("button",{type:"button",class:"resource-action"},"下载"),remove=serviceNode("button",{type:"button",class:"resource-action"},"删除");download.addEventListener("click",async()=>{try{const response=await storageRequest("/api/v1/storage/"+encodeURIComponent(item.id)+"/object?key="+encodeURIComponent(obj.key));const blob=await response.blob(),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=String(obj.key).split("/").pop()||"file";a.click();URL.revokeObjectURL(url);}catch(e){toast(e.message||"下载失败");}});remove.addEventListener("click",async()=>{if(!window.confirm("确认删除该文件？"))return;try{await apiRequest("/api/v1/storage/"+encodeURIComponent(item.id)+"/objects",{method:"DELETE",body:{keys:[obj.key]}});toast("文件已删除");await loadFiles();}catch(e){toast(e.message||"删除失败");}});const modified=serviceNode("small",{},obj.lastModified?new Date(obj.lastModified).toLocaleString():"时间暂未返回"),preview=serviceNode("button",{type:"button",class:"resource-action"},"预览"),copy=serviceNode("button",{type:"button",class:"resource-action"},"复制访问链接");preview.addEventListener("click",async()=>{try{const response=await storageRequest("/api/v1/storage/"+encodeURIComponent(item.id)+"/object?key="+encodeURIComponent(obj.key));const blob=await response.blob(),url=URL.createObjectURL(blob);window.open(url,"_blank","noopener");setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(e){toast(e.message||"预览失败");}});copy.addEventListener("click",async()=>{const url=window.location.origin+"/api/v1/storage/"+encodeURIComponent(item.id)+"/object?key="+encodeURIComponent(obj.key);try{await navigator.clipboard.writeText(url);toast("已复制本平台访问链接（需登录）");}catch{toast("复制失败，请检查剪贴板权限");}});row.append(pick,name,size,modified,preview,download,copy,remove);list.append(row);}state.dataset.state="ready";state.textContent=(data.objects||[]).length+" 个文件"+(data.hasMore?" · 还有更多文件，请缩小搜索范围":"");if(!(data.objects||[]).length){const empty=resourceCard("这里还没有文件",search.value.trim()?"没有找到匹配的文件，请调整关键词。":"选择或拖入文件即可开始使用。");empty.classList.add("storage-file-empty");list.append(empty);state.textContent="当前目录暂无文件。";}}catch(e){state.dataset.state="error";state.textContent=(e.message||"文件列表读取失败")+" 可点击“刷新文件”重试。";}};refresh.addEventListener("click",loadFiles);search.addEventListener("input",()=>{clearTimeout(search._timer);search._timer=setTimeout(loadFiles,180);});const sendFile=selected=>new Promise((resolve,reject)=>{const xhr=new XMLHttpRequest(),key=crypto.randomUUID().replace(/-/g,"");xhr.open("POST",apiBase+"/api/v1/storage/"+encodeURIComponent(item.id)+"/objects");xhr.setRequestHeader("Content-Type",selected.type||"application/octet-stream");xhr.setRequestHeader("Idempotency-Key",key);xhr.setRequestHeader("X-File-Name",encodeURIComponent(selected.name));if(clientDeviceId)xhr.setRequestHeader("X-Device-Id",clientDeviceId);if(safeW&&safeW.initData)xhr.setRequestHeader("X-SafeW-Init-Data",safeW.initData);xhr.upload.onprogress=e=>{if(e.lengthComputable){const pct=Math.round(e.loaded/e.total*100);state.dataset.state="uploading";state.textContent="正在上传 "+selected.name+"："+pct+"%（"+formatResourceBytes(e.loaded)+" / "+formatResourceBytes(e.total)+"）";}};xhr.onload=()=>{if(xhr.status>=200&&xhr.status<300)resolve();else{let msg="上传失败";try{msg=JSON.parse(xhr.responseText).message||msg;}catch{}reject(new Error(msg));}};xhr.onerror=()=>reject(new Error("网络连接中断，上传未完成。"));xhr.send(selected);});file.addEventListener("change",async()=>{const selectedFiles=Array.from(file.files||[]);if(!selectedFiles.length)return;const maxBytes=Number(f.maxUploadBytes||20971520),invalid=selectedFiles.find(selected=>selected.size>maxBytes);if(invalid){state.dataset.state="error";state.textContent="“"+invalid.name+"”超过单文件限制 "+formatResourceBytes(maxBytes)+"，未开始上传。";toast("文件超过当前上传大小限制");file.value="";return;}upload.setAttribute("aria-busy","true");file.disabled=true;try{for(let index=0;index<selectedFiles.length;index++){state.textContent="准备上传 "+(index+1)+"/"+selectedFiles.length+"："+selectedFiles[index].name;await sendFile(selectedFiles[index]);}state.dataset.state="ready";state.textContent="上传完成，正在刷新文件列表…";toast("文件上传完成");await loadFiles();}catch(e){state.dataset.state="error";state.textContent=(e.message||"上传失败")+" 可检查文件后重试。";toast(e.message||"上传失败");}finally{upload.removeAttribute("aria-busy");file.disabled=false;file.value="";}});upload.addEventListener("dragover",e=>{e.preventDefault();upload.classList.add("is-dragging");});upload.addEventListener("dragleave",()=>upload.classList.remove("is-dragging"));upload.addEventListener("drop",e=>{e.preventDefault();upload.classList.remove("is-dragging");const dropped=Array.from(e.dataTransfer?.files||[]);if(!dropped.length){state.dataset.state="error";state.textContent="未检测到可上传文件，请点击此处重新选择。";return;}try{const transfer=new DataTransfer();for(const selected of dropped)transfer.items.add(selected);file.files=transfer.files;file.dispatchEvent(new Event("change",{bubbles:true}));}catch{state.dataset.state="error";state.textContent="当前浏览器暂不支持拖拽上传，请点击“选择或拖入文件”选择文件。";}});batchDelete.addEventListener("click",async()=>{if(!selectedKeys.size||!window.confirm("确认删除选中的 "+selectedKeys.size+" 个文件？"))return;try{await apiRequest("/api/v1/storage/"+encodeURIComponent(item.id)+"/objects",{method:"DELETE",body:{keys:[...selectedKeys]}});toast("所选文件已删除");await loadFiles();}catch(e){toast(e.message||"批量删除失败");}});await loadFiles();const usage=serviceNode("button",{type:"button",class:"resource-action"},"查看告警与用量");usage.addEventListener("click",async()=>{try{const data=await apiRequest("/api/v1/storage/"+encodeURIComponent(item.id)+"/usage");const alerts=Array.isArray(data.alerts)?data.alerts:[];const note=serviceNode("div",{class:"storage-billing-preview"});note.append(serviceNode("b",{},"用量与账单预览"),serviceNode("p",{},"已用容量："+formatResourceBytes(data.usedBytes||0)+" / "+formatResourceBytes(data.quotaBytes||0)),serviceNode("p",{},"已记录流量："+formatResourceBytes(data.trafficBytes||0)+" / "+formatResourceBytes(data.trafficQuotaBytes||0)),serviceNode("p",{},"费用金额暂不展示：当前用量尚未完成真实账单对账。"));if(alerts.length)note.append(serviceNode("p",{}, "用量提醒："+alerts.map(a=>String(a.metric==="capacity"?"容量":"流量")+a.threshold+"%").join("、")));card.append(note);}catch(e){toast(e.message||"用量读取失败");}});card.append(usage);const domainPanel=resourceCard("自定义域名","添加 TXT 验证记录，完成后可重新检查。");const domainForm=serviceNode("form",{class:"storage-file-toolbar"}),domainInput=serviceNode("input",{type:"text",placeholder:"example.com","aria-label":"自定义域名"}),domainSubmit=serviceNode("button",{type:"submit",class:"resource-action"},"绑定域名");domainSubmit.disabled=!f.domainBinding;domainForm.append(domainInput,domainSubmit);domainForm.addEventListener("submit",async ev=>{ev.preventDefault();try{const key=crypto.randomUUID().replace(/-/g,"");const result=await apiRequest("/api/v1/storage/"+encodeURIComponent(item.id)+"/domain",{method:"PUT",headers:{"Idempotency-Key":key},body:{domain:domainInput.value.trim()}});toast(result.result?.verified?"域名验证通过":"已生成验证记录，请按提示添加 TXT 记录");await load();}catch(e){toast(e.message||"域名绑定暂不可用");}});domainPanel.append(domainForm);if(item.domainBinding){const binding=item.domainBinding;domainPanel.append(serviceNode("p",{class:"resource-card-meta"},String(binding.domain||"")+" · "+(binding.status==="verified"?"已验证":"待验证")));for(const record of binding.result?.records||[]){const row=serviceNode("div",{class:"storage-file-row"});row.append(serviceNode("b",{},String(record.type||"TXT")),serviceNode("code",{},String(record.name||"")),serviceNode("small",{},String(record.value||"")));domainPanel.append(row);}const verify=serviceNode("button",{type:"button",class:"resource-action"},"重新验证");verify.disabled=!f.domainBinding;verify.addEventListener("click",async()=>{try{const key=crypto.randomUUID().replace(/-/g,"");const result=await apiRequest("/api/v1/storage/"+encodeURIComponent(item.id)+"/domain/verify",{method:"POST",headers:{"Idempotency-Key":key},body:{}});toast(result.result?.verified?"域名验证通过":"尚未检测到验证记录");await load();}catch(e){toast(e.message||"验证失败");}});const unbind=serviceNode("button",{type:"button",class:"resource-action"},"解绑");unbind.disabled=!f.domainCancel;unbind.addEventListener("click",async()=>{try{const key=crypto.randomUUID().replace(/-/g,"");await apiRequest("/api/v1/storage/"+encodeURIComponent(item.id)+"/cancel-domain",{method:"POST",headers:{"Idempotency-Key":key},body:{}});toast("解绑请求已处理");await load();}catch(e){toast(e.message||"解绑暂不可用");}});domainPanel.append(verify,unbind);}card.append(domainPanel);const renew=serviceNode("button",{type:"button",class:"resource-action"},"续费与订单");renew.disabled=!f.renew;renew.title=renew.disabled?"真实账本尚未接入，暂不接受扣款":"提交续费订单";renew.addEventListener("click",async()=>{try{const key=crypto.randomUUID().replace(/-/g,"");await apiRequest("/api/v1/storage/"+encodeURIComponent(item.id)+"/renew",{method:"POST",headers:{"Idempotency-Key":key},body:{}});toast("续费订单已提交");}catch(e){toast(e.message||"续费暂不可用");}});card.append(renew);spacesRoot.append(card);}status.textContent="空间资产已同步；文件操作按本人权限执行。";}catch(e){status.textContent=e.message||"存储服务暂不可用。";spacesRoot.append(resourceCard("暂时无法读取存储空间","请稍后刷新，不会展示虚构资产或订单。"));}};
    root.querySelector("#refreshStorageConsole").addEventListener("click",load);await load();
  }
  async function loadServerConsole(root){
    if(!root)return;root.replaceChildren();root.innerHTML='<div class="resource-console"><section class="resource-overview"><div><span class="eyebrow">CLOUD SERVERS</span><h2>云服务器控制台</h2><p id="serverConsoleStatus">正在读取可用规格与实例…</p></div><span class="resource-status" id="serverFeatureState">灰度关闭</span></section><section class="resource-section"><div class="section-title"><h2>可用服务器规格</h2><span>仅展示当前可用规格</span></div><div class="resource-grid" id="serverPlanList"></div></section><section class="resource-section server-global-map" id="serverGlobalMap"><div class="section-title"><div><h2>全球服务器分布</h2><p>公开浏览 · 点击区域查看介绍</p></div><span class="resource-status">区域导航</span></div><div class="server-map-layout"><div class="server-map-visual" role="group" aria-label="全球区域交互示意图"><svg viewBox="0 0 800 360" role="img" aria-label="全球区域示意图，标记可点击选择"><defs><pattern id="serverMapDots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.15" fill="#9bb6dc" opacity=".48"/></pattern><linearGradient id="serverMapOcean" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7fbff"/><stop offset="1" stop-color="#eaf3ff"/></linearGradient></defs><rect x="0" y="0" width="800" height="360" rx="18" fill="url(#serverMapOcean)"/><g fill="url(#serverMapDots)" stroke="#b8cce6" stroke-width="1.4" opacity=".95"><path d="M88 75 132 45 194 49 231 72 251 101 224 126 205 151 178 156 165 189 135 181 117 150 93 132 73 102Z"/><path d="m225 190 35 16 25 44-12 43-21 38-19-18-7-47-20-41Z"/><path d="m365 78 33-25 61 4 29 22-15 28-36 13-19 33-33-8-21-31Z"/><path d="m430 148 44-18 57 16 26 42-16 47-37 29-28-28-28-43Z"/><path d="m501 78 53-30 100 7 58 36-17 43-50 9-31 31-48-13-30-35-42-7Z"/><path d="m604 197 49-14 50 26-17 39-54 14-40-29Z"/><path d="m707 283 28-8 21 16-14 17-31-5Z"/></g><g stroke="#b6c9e3" stroke-dasharray="4 7" fill="none" opacity=".7"><path d="M35 180H765M400 20V340M100 70Q400 310 700 70M100 290Q400 50 700 290"/></g><g class="server-map-pins"><g class="server-map-pin" data-map-region="north-america" role="button" tabindex="0" aria-label="选择北美区域" aria-pressed="false"><circle cx="205" cy="112" r="14"/><circle cx="205" cy="112" r="5"/><text x="222" y="99">北美</text></g><g class="server-map-pin" data-map-region="south-america" role="button" tabindex="0" aria-label="选择南美区域" aria-pressed="false"><circle cx="285" cy="250" r="14"/><circle cx="285" cy="250" r="5"/><text x="302" y="237">南美</text></g><g class="server-map-pin" data-map-region="europe" role="button" tabindex="0" aria-label="选择欧洲区域" aria-pressed="false"><circle cx="455" cy="105" r="14"/><circle cx="455" cy="105" r="5"/><text x="472" y="92">欧洲</text></g><g class="server-map-pin" data-map-region="middle-east" role="button" tabindex="0" aria-label="选择中东区域" aria-pressed="false"><circle cx="505" cy="170" r="14"/><circle cx="505" cy="170" r="5"/><text x="522" y="157">中东</text></g><g class="server-map-pin" data-map-region="east-asia" role="button" tabindex="0" aria-label="选择东亚区域" aria-pressed="false"><circle cx="650" cy="125" r="14"/><circle cx="650" cy="125" r="5"/><text x="667" y="112">东亚</text></g><g class="server-map-pin" data-map-region="southeast-asia" role="button" tabindex="0" aria-label="选择东南亚区域" aria-pressed="false"><circle cx="635" cy="205" r="14"/><circle cx="635" cy="205" r="5"/><text x="652" y="192">东南亚</text></g></g></svg><div class="server-map-legend"><span><i></i> 可交互区域</span><small>示意图 · 非实时节点状态</small></div></div><div class="server-map-sidebar"><div class="server-map-region-list" id="serverMapRegionList"></div><div class="server-map-selection" id="serverMapSelection" aria-live="polite"></div></div></div><p class="resource-note">地图向所有访客开放，无需登录或购买。区域位置用于浏览导航；真实机房地址、节点数量、库存和在线状态仅在服务目录提供可验证数据后展示。</p></section><section class="resource-section"><div class="section-title"><h2>我的服务器</h2><button type="button" class="text-button" id="refreshServerConsole">刷新</button></div><div class="resource-list" id="serverInstanceList"></div></section><section class="resource-section server-live-readiness"><div class="section-title"><h2>实时资源监控</h2><span class="resource-status">暂未接入</span></div><p class="resource-note">CPU、内存、磁盘与网络指标尚无可核实的实例级数据来源；接通前不会显示估算值或虚构运行状态。</p></section><section class="resource-section server-terminal-readiness"><div class="section-title"><h2>在线终端</h2><span class="resource-status">暂未开放</span></div><p class="resource-note">当前没有可用的实例专属安全连接通道。正式开放前必须完成实例归属校验、短时授权、会话隔离、超时断连与操作审计；不会向浏览器提供服务器密码或宿主机管理员权限。</p></section><p class="resource-note">云服务器当前为预留阶段。只有服务已开放的区域、库存、规格和管理动作才会展示；未接通的能力保持只读，不会触发资源开通。</p></div>';
    const status=root.querySelector("#serverConsoleStatus"),feature=root.querySelector("#serverFeatureState"),plansRoot=root.querySelector("#serverPlanList"),instancesRoot=root.querySelector("#serverInstanceList");
    const mapRegions=[
      {id:"north-america",name:"北美",sub:"North America",x:205,y:112,desc:"查看北美区域介绍与可用服务器规格。"},
      {id:"south-america",name:"南美",sub:"South America",x:285,y:250,desc:"查看南美区域介绍与可用服务器规格。"},
      {id:"europe",name:"欧洲",sub:"Europe",x:455,y:105,desc:"查看欧洲区域介绍与可用服务器规格。"},
      {id:"middle-east",name:"中东",sub:"Middle East",x:505,y:170,desc:"查看中东区域介绍与可用服务器规格。"},
      {id:"east-asia",name:"东亚",sub:"East Asia",x:650,y:125,desc:"查看东亚区域介绍与可用服务器规格。"},
      {id:"southeast-asia",name:"东南亚",sub:"Southeast Asia",x:635,y:205,desc:"查看东南亚区域介绍与可用服务器规格。"}
    ];
    const mapPanel=root.querySelector("#serverGlobalMap");
    if(mapPanel){
      const regionButtons=mapPanel.querySelector("#serverMapRegionList"),mapStatus=mapPanel.querySelector("#serverMapSelection");
      const selectRegion=(id)=>{const item=mapRegions.find(x=>x.id===id)||mapRegions[0];mapPanel.querySelectorAll("[data-map-region]").forEach(el=>{const active=el.dataset.mapRegion===item.id;el.classList.toggle("is-active",active);el.setAttribute("aria-pressed",String(active));});mapStatus.replaceChildren();mapStatus.append(serviceNode("b",{},item.name+" · 区域导航"),serviceNode("p",{},item.desc+" 当前展示的是可交互区域入口，不代表该区域已有实际部署节点或实时在线状态。"));const action=serviceNode("button",{type:"button",class:"resource-action"},"查看服务器规格");action.addEventListener("click",()=>plansRoot.scrollIntoView({behavior:"smooth",block:"start"}));mapStatus.append(action);};
      regionButtons.innerHTML=mapRegions.map(x=>'<button type="button" class="server-map-region" data-map-region="'+x.id+'" aria-pressed="false"><span>'+x.name+'</span><small>'+x.sub+'</small></button>').join("");
      mapPanel.querySelectorAll("[data-map-region]").forEach(el=>{el.addEventListener("click",()=>selectRegion(el.dataset.mapRegion));el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();selectRegion(el.dataset.mapRegion);}});});
      selectRegion("east-asia");
    }
    const load=async()=>{status.textContent="正在同步可用规格与本人实例…";plansRoot.replaceChildren();instancesRoot.replaceChildren();try{const [catalog,owned]=await Promise.all([apiRequest("/api/v1/servers/plans"),apiRequest("/api/v1/servers")]);const f=catalog.features||{};feature.textContent=f.orders?"订单灰度已启用":"功能预留";feature.classList.toggle("is-enabled",Boolean(f.orders));const plans=Array.isArray(catalog.plans)?catalog.plans:[];if(!plans.length)plansRoot.append(resourceCard("暂无可用服务器规格",catalog.reason==="SERVER_UPSTREAM_NOT_CONFIGURED"?"尚未配置服务器服务目录，不展示虚构 CPU、内存、区域、流量或价格。":"当前暂无可售规格。"));for(const plan of plans){const spec=[plan.region?"区域 "+plan.region:"",plan.node?"节点 "+plan.node:"",plan.zone?"可用区 "+plan.zone:"",plan.availabilityZone?"节点区 "+plan.availabilityZone:"",plan.capacity?("容量 "+JSON.stringify(plan.capacity)):"",plan.traffic?("流量 "+JSON.stringify(plan.traffic)):"",plan.stock!==null&&plan.stock!==undefined?"库存 "+plan.stock:"","状态 "+String(plan.status||"未知")].filter(Boolean).join(" · ");const card=resourceCard(plan.name||plan.id,spec||"规格参数以可用目录为准");const cap=plan.capabilities||{};card.append(serviceNode("small",{class:"resource-card-meta"},"能力："+["power","reinstall","console","snapshot","renew"].map(k=>k+":"+(cap[k]?"支持":"不支持/未开放")).join(" · ")));const buy=serviceNode("button",{type:"button",class:"resource-action"},"创建服务器订单");buy.disabled=!(f.orders&&f.catalogReady&&f.billingReady)||plan.available!==true||(plan.stock!==null&&plan.stock!==undefined&&Number(plan.stock)===0)||["unavailable","sold_out","out_of_stock","disabled"].includes(String(plan.status).toLowerCase());buy.title=buy.disabled?"当前无库存、服务器订单灰度或真实支付能力未就绪":"";buy.addEventListener("click",async()=>{buy.disabled=true;try{const key=crypto.randomUUID();await apiRequest("/api/v1/servers",{method:"POST",headers:{"Idempotency-Key":key},body:{planId:plan.id}});toast("服务器订单已创建");await load();}catch(e){toast(e.message||"服务器订单暂不可用");}finally{buy.disabled=!(f.orders&&f.catalogReady&&f.billingReady);}});card.append(buy);plansRoot.append(card);}
      const items=Array.isArray(owned.items)?owned.items:[];if(!items.length)instancesRoot.append(resourceCard("暂无服务器实例","完成真实订单和服务目录履约后，实例会出现在这里。"));for(const item of items){const caps=item.capabilities||{},risk=item.risk||{},stateLabel=({pending_provision:"等待开通",active:"运行中",expiring:"即将到期",expired_frozen:"已冻结",reclaimed:"已回收"})[String(item.status||"")]||String(item.status||"状态未知"),riskText="出站高危端口："+(risk.egressHighRiskPortsBlocked===true?"已限制":risk.egressHighRiskPortsBlocked===false?"未确认限制":"状态未返回")+" · 滥用状态："+String(risk.abuseStatus||"未返回"),card=resourceCard(String(item.name||item.hostname||item.id),String(item.region||"区域未返回")+" · "+stateLabel,riskText+" · 到期："+String(item.expiresAt||"暂无"));const actions=serviceNode("div",{class:"resource-actions"});for(const [key,label] of [["power","电源管理"],["reinstall","重装系统"],["console","控制台"],["snapshot","快照"],["renew","续费"]]){const button=serviceNode("button",{type:"button",class:"resource-action"},label);button.disabled=!caps[key]||(key!=="renew"&&!f.provision);if(button.disabled)button.title="暂不支持该能力或当前灰度关闭";button.addEventListener("click",async()=>{try{const idem=crypto.randomUUID();const suffix=key==="renew"?"/renew":"/actions/"+key;const result=await apiRequest("/api/v1/servers/"+encodeURIComponent(item.id)+suffix,{method:"POST",headers:{"Idempotency-Key":idem},body:{}});toast(key==="renew"?"续费订单已提交":"已向服务目录提交操作请求");if(result.result?.status)status.textContent="服务返回状态："+String(result.result.status);}catch(e){toast(e.message||"操作未完成");}});actions.append(button);}card.append(actions);instancesRoot.append(card);}
      status.textContent="规格和实例已同步；控制动作按可用能力判断。";
    }catch(e){status.textContent=e.message||"服务器目录暂不可用。";plansRoot.append(resourceCard("服务器服务暂未就绪","当前不提供假套餐；待接入真实服务目录后自动透传。"));instancesRoot.append(resourceCard("实例列表暂不可用","当前没有可确认的服务器实例。"));}};
    root.querySelector("#refreshServerConsole").addEventListener("click",load);await load();
  }
  const automationServiceMeta={
    ssl:{title:"证书管理",kind:"ssl",pending:"证书申请与自动续期暂未开启。",empty:"暂无证书记录",action:"申请证书"},
    sites:{title:"站点部署",kind:"site",pending:"站点部署能力暂未开启。",empty:"暂无站点部署记录",action:"创建站点"},
    monitoring:{title:"巡检规则",kind:"monitoring",pending:"自动巡检与通知规则暂未开启。",empty:"暂无监控记录",action:"新增监控规则"}
  };
  async function loadAutomationService(key,root){
    if((key==="sites"||key==="monitoring"||key==="ai")&&typeof window.QTDNSRenderAutomation==="function"){await window.QTDNSRenderAutomation(key,root);return;}
    const meta=automationServiceMeta[key];if(!meta||!root)return;
    root.replaceChildren();
    const overview=serviceNode("section",{class:"automation-overview"});
    overview.append(serviceNode("div",{class:"automation-overview-copy"},meta.pending));
    const badge=serviceNode("span",{class:"automation-state-badge is-pending"},"待开启");
    overview.append(badge);
    const action=serviceNode("button",{type:"button",class:"automation-primary",disabled:"disabled"},meta.action);
    overview.append(action);
    const toolbar=serviceNode("div",{class:"automation-toolbar"});
    const search=serviceNode("input",{type:"search",placeholder:"搜索域名、资源或处理摘要","aria-label":"搜索服务记录"});
    const filter=serviceNode("select",{"aria-label":"筛选记录状态"});
    filter.innerHTML='<option value="">全部状态</option><option value="active">正常</option><option value="pending">待处理</option><option value="processing">处理中</option><option value="failed">失败</option><option value="expired">已到期</option>';
    const refresh=serviceNode("button",{type:"button",class:"automation-refresh"},"刷新状态");
    toolbar.append(search,filter,refresh);
    const status=serviceNode("p",{class:"automation-status","role":"status","aria-live":"polite"},"正在读取服务状态…");
    const list=serviceNode("div",{class:"automation-record-list"});
    const features=serviceNode("div",{class:"automation-feature-grid"});
    const featureItems=key==="sites"?[["模板站点","选择现成页面样式，绑定本人域名后发布。"],["静态页面","上传或维护静态页面内容。"],["跳转页面","设置访问跳转目标并查看生效状态。"]]:key==="monitoring"?[["域名到期","提前检查域名有效期与续期提醒。"],["解析变化","巡检 NS、A、CNAME 与 TXT 变化。"],["网页状态","检查 HTTP 可用性与异常响应。"],["证书有效期","跟踪证书到期时间与状态变化。"]]:[["本人域名","仅为本人名下且状态正常的域名申请。"],["到期提醒","查看有效期、续期状态与历史记录。"]];
    featureItems.forEach(([title,desc])=>{const item=serviceNode("article",{class:"automation-feature"});item.append(serviceNode("b",{},title),serviceNode("p",{},desc));features.append(item);});
    const rules=serviceNode("section",{class:"automation-rule-note"});
    const ruleText=key==="ssl"?"证书签发、验证与续期均以真实服务结果为准；当前未开放时不会显示为已签发。":key==="sites"?"部署状态只读取真实发布记录；当前能力未开放，不会生成虚假的部署结果。":"异常只向本人发送提醒，不会自动修改你的域名或解析记录。";
    rules.append(serviceNode("b",{},meta.title+"说明"),serviceNode("p",{},ruleText));
    root.append(overview,features,toolbar,status,list,rules);
    let rows=[];
    const labels={active:"正常",pending:"待处理",pending_verification:"待验证",processing:"处理中",failed:"失败",expired:"已到期",disabled:"已停用",deployed:"已部署",succeeded:"已完成"};
    const render=()=>{list.replaceChildren();const q=search.value.trim().toLowerCase(),st=filter.value;const shown=rows.filter(x=>{const value=String(x.status||"pending");const matches= !st||value===st||(st==="pending"&&["pending_verification","pending_dns","queued"].includes(value))||(st==="processing"&&["running","checking"].includes(value));return matches&&(!q||(String(x.domain||x.resource||x.name||"")+" "+String(x.summary||x.subject||"")+" "+String(x.id||"")).toLowerCase().includes(q));});for(const item of shown){const card=serviceNode("article",{class:"automation-record"});const head=serviceNode("div",{class:"automation-record-head"});head.append(serviceNode("b",{},String(item.domain||item.resource||item.name||"服务记录")),serviceNode("span",{class:"automation-state-badge "+(item.status==="active"||item.status==="succeeded"||item.status==="deployed"?"is-success":"is-pending")},labels[item.status]||"状态待更新"));card.append(head,serviceNode("p",{},String(item.summary||item.subject||item.description||"记录状态以服务端最新结果为准。")));const metaLine=[item.expiresAt?"到期："+new Date(item.expiresAt).toLocaleString():"",item.updatedAt?"更新："+new Date(item.updatedAt).toLocaleString():"",item.createdAt?"创建："+new Date(item.createdAt).toLocaleString():""].filter(Boolean).join(" · ");if(metaLine)card.append(serviceNode("small",{},metaLine));list.append(card);}if(!shown.length)list.append(serviceNode("div",{class:"automation-empty"},rows.length?"没有符合条件的记录。":meta.empty));};
    const refreshRows=async()=>{refresh.disabled=true;status.textContent="正在同步最新状态…";try{const data=await apiRequest("/api/v1/automation/"+key);rows=Array.isArray(data.items)?data.items:[];const ready=data.ready===true;badge.textContent=ready?"已就绪":"待开启";badge.classList.toggle("is-success",ready);badge.classList.toggle("is-pending",!ready);overview.querySelector(".automation-overview-copy").textContent=data.notice||meta.pending;action.disabled=!ready||data.actionAvailable!==true;action.onclick=null;status.textContent=(ready?"服务状态已更新。":"当前服务暂未开放。")+" · "+rows.length+" 条记录";render();}catch(e){rows=[];status.textContent=e.message||"服务状态暂时无法读取，请稍后刷新。";render();}finally{refresh.disabled=false;}};
    search.addEventListener("input",render);filter.addEventListener("change",render);refresh.addEventListener("click",refreshRows);
    refreshRows();
  }

  if(automationServiceMeta[initialPage])loadAutomationService(initialPage,$("#"+initialPage+"Content"));
  if(initialPage==="storage")loadStorageConsole($("#storageContent"));
  if(initialPage==="servers")loadServerConsole($("#serversContent"));
  async function openService(key){
    if(key==="notifications"){showTab("home");requestAnimationFrame(()=>{$("#homeNoticeList")?.scrollIntoView({behavior:"smooth",block:"start"});$("#refreshHomeNotices")?.click();});return;}
    if(key==="security"){document.querySelector(".me-account-tools")?.scrollIntoView({behavior:"smooth",block:"center"});return;}
    if(key==="dns"){showTab("records");return;}
    if(key==="orders"){const back=$("#orderBackButton");back.dataset.go="home";back.textContent="‹ 返回首页";showTab("orders");return;}
    const def=serviceDefinitions[key];if(!def)return;const from=navigationStack[navigationStack.length-1]||"home",targetPage=def.page||"service";
    const back=$("#"+(def.page?key:"service")+"BackButton");if(back){back.dataset.go=from==="service"?"home":from;back.textContent=from==="me"?"‹ 返回我的":from==="domains"?"‹ 返回域名":"‹ 返回首页";}
    if(def.page){const root=$("#"+key+"Content");showTab(targetPage);if(key==="storage"||key==="servers")return;await loadAutomationService(key,root);return;}
    $("#servicePageTitle").textContent=def.title;$("#servicePageDescription").textContent=def.description;
    const root=$("#servicePageContent");root.replaceChildren();showTab("service");
    const loading=serviceNode("div",{class:"skeleton-card"});root.append(loading);
    try{
      root.replaceChildren();
      if(key==="dns"){
        const form=serviceNode("form",{class:"stack-form"});
        form.innerHTML='<label>域名<input name="domain" required inputmode="url" placeholder="example.com / 晴天.中国"></label><label>筛选记录<input name="filter" type="search" placeholder="主机记录、类型或记录值"></label><button type="submit">查询解析记录</button><output aria-live="polite">输入本人名下的域名后查询。</output>';
        const out=form.querySelector("output"),btn=form.querySelector("button"),filter=form.elements.filter;
        const list=serviceNode("div",{class:"commerce-list"});let rows=[];
        const render=()=>{list.replaceChildren();const q=filter.value.trim().toLowerCase();const shown=rows.filter(x=>(String(x.name||"")+" "+String(x.type||"")+" "+String(x.address||x.text||"")).toLowerCase().includes(q));for(const item of shown){const card=serviceNode("article",{class:"commerce-card"});card.append(serviceNode("b",{},String(item.name||"@")+" · "+String(item.type||"")),serviceNode("p",{},"记录值："+String(item.address||item.text||"")+" · TTL "+String(item.ttl||"默认")));list.append(card);}if(!shown.length)list.append(serviceNode("div",{class:"empty-card"},rows.length?"没有匹配的解析记录。":"暂无解析记录"));};
        form.addEventListener("submit",async e=>{e.preventDefault();const domain=normalizeDomain(form.elements.domain.value);if(!domain){out.textContent="请输入有效域名。";return;}btn.disabled=true;out.textContent="正在查询…";try{const r=await apiRequest("/api/v1/domains/"+encodeURIComponent(domain)+"/dns-records");rows=Array.isArray(r.items)?r.items:[];out.textContent="查询完成，共 "+rows.length+" 条记录。";render();}catch(err){rows=[];out.textContent=err.message||"查询服务暂不可用，请稍后重试。";render();}finally{btn.disabled=false;}});
        filter.addEventListener("input",render);root.append(form,list);
      }else if(key==="subdomains"){
        const poolCatalog=["aisou.ccwu.cc","aisou.cc.cd","aisou.us.ci","aisou.bot.cd","aisou.new.tg","lynli.kz.ci","mtproxy.de5.net","socks5.kz.ci","lynli.de5.net"].map(x=>"."+x);
        const cachedPools=(()=>{try{const v=JSON.parse(localStorage.getItem("qtdns-subdomain-pools-v1")||"[]");return Array.isArray(v)?v:[];}catch{return [];}})();
        let activePools=cachedPools.filter(x=>poolCatalog.includes(x));let poolsFresh=false,poolsLoading=false;
        let points=0,credits=0,permanentCredits=0,membership=null,accountReady=false,checking=false,checkTimer=null,checkSeq=0,checkResult=null,claims=[],claimsLoading=false,claimSubmitting=false;
        root.innerHTML=`
