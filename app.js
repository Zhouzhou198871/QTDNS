/* QT DNS asset build: 2026.12.21-site-experience-release7 */
window.__QTDNS_ASSET_BUILD__ = "2026.12.21-site-experience-release7";
(() => {
  const $ = (selector) => document.querySelector(selector);
  const pages = ["home", "domains", "orders", "records", "me", "service", "ssl", "sites", "storage", "servers", "sending", "monitoring", "ai"];
  const toast = (message) => {
    const element = $("#toast");
    element.textContent = message;
    element.classList.add("show");
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => element.classList.remove("show"), 2400);
  };

  const legalContent = {
    terms:{title:"服务条款",sections:[
      ["服务说明","QT DNS（晴天域礼）为用户提供域名查询、二级域名领取、DNS 解析管理、积分邀请权益与域名邮箱转发服务。"],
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
      ["仅限合法合规用途","个人主页、正常网站/应用、邮件转发与技术测试；禁止任何违法违规与滥用行为。"],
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
      ["服务申请","邮件转发配置需完成域名验证后方可使用；未完成验证时仅显示待验证状态。"],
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
    if (safeW && safeW.initData) headers["X-SafeW-Init-Data"] = safeW.initData;
    const response = await fetch(`${apiBase}${path}`, {
      ...options,
      credentials: "include",
      headers: { ...headers, ...options.headers },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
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
  const mailSubscription = $("#browserMailSubscription");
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
      if (codeHostLogin) codeHostLogin.hidden = !session.providers?.codeHost;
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
          mailSubscription: Boolean(mailSubscription?.checked)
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
  $("#openRechargeEntry")?.addEventListener("click",()=>{
    if(!hasAccountSession()){toast("请先登录后查看账户充值");return;}
    if(rechargeBalancePreview)rechargeBalancePreview.textContent=$("#balance")?.textContent||"暂不可读取";
    if(rechargeDialog?.showModal)rechargeDialog.showModal();
    else if(rechargeDialog)rechargeDialog.setAttribute("open","");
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
  async function openOfficialGroup(event){event?.preventDefault?.();let url="";try{const config=await apiRequest("/api/v1/public/config");url=String(config.officialGroupUrl||"").trim();if(!/^https:\/\/sfw\.bar\/\+[A-Za-z0-9_-]+$/i.test(url)){toast("打开失败，请稍后重试");return;}if(safeW&&typeof safeW.openSafeWLink==="function"){try{const result=safeW.openSafeWLink(url);if(result&&typeof result.then==="function")await result;return;}catch(error){notifySdkError("group navigation",error);}}try{await navigator.clipboard.writeText(url);toast("群链接已复制");}catch{toast("打开失败，请稍后重试");}}catch(error){notifySdkError("group navigation",error);toast("打开失败，请稍后重试");}}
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
  document.querySelectorAll("[data-service]").forEach(button=>button.addEventListener("click",()=>{const key=button.dataset.service;if(key==="mail"){window.location.assign("/mail/");return;}if(key==="sending"){window.location.assign("/mail/#sending");return;}openService(key);}));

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
    mail:{title:"域名邮箱",description:"登录邮箱、管理多邮箱、别名转发与发信认证。",kind:"mail"},
    points:{title:"积分商城",description:"查看积分、签到方式、兑换和奖励记录。",kind:"points"},
    dns:{title:"DNS 解析查询",description:"输入本人域名，查询解析记录与当前状态。",kind:"dns"},
    ssl:{title:"SSL 证书",description:"管理本人域名的证书状态、到期提醒与续期记录。",page:"ssl"},
    sites:{title:"静态站点",description:"选择站点方案、绑定本人域名并查看部署状态。",page:"sites"},
    storage:{title:"对象存储",description:"查看可用存储套餐、空间用量、域名绑定与续费。",page:"storage"},
    servers:{title:"云服务器",description:"查看可用规格、实例状态与可用管理能力。",page:"servers"},
    sending:{title:"发信服务",description:"登录邮箱、管理多邮箱、别名转发与发信认证。",page:"sending"},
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
    if(!root)return;
    root.replaceChildren();
    root.innerHTML='<div class="resource-console server-console"><section class="server-hero"><div class="server-hero-copy"><span class="server-kicker">QINGTIAN CLOUD · COMPUTE</span><h2>云服务器 · 专业控制台</h2><p>从选型、部署到运维，所有规格、库存、价格与实例状态均以实时服务目录为准。</p><div class="server-hero-tags"><span>弹性计算</span><span>区域可选</span><span>安全隔离</span><span>全生命周期管理</span></div></div><div class="server-hero-orbit" aria-hidden="true"><i></i><b></b><span></span></div><div class="server-hero-status"><span class="server-live-dot"></span><span id="serverFeatureState">正在检查服务状态</span><small id="serverConsoleStatus" role="status" aria-live="polite">页面已就绪，正在同步真实资源目录…</small></div></section><section class="server-value-grid"><article><b>透明规格</b><span>核心、内存、磁盘、网络按真实目录展示</span></article><article><b>清晰计费</b><span>下单前核对周期、区域、库存与费用</span></article><article><b>安全交付</b><span>付款确认后执行安全策略与实例开通</span></article><article><b>持续运维</b><span>电源、重装、快照和续费按能力开放</span></article></section><section class="server-market-section"><div class="server-section-head"><div><span class="server-section-kicker">COMPUTE MARKETPLACE</span><h3>选择云服务器</h3><p>先按业务需求筛选，再查看完整配置和购买条件。</p></div><button type="button" class="server-refresh" id="refreshServerConsole">刷新目录</button></div><div class="server-filter-bar"><label>搜索规格<input id="serverPlanSearch" type="search" placeholder="搜索套餐名称、区域或节点"></label><label>区域<select id="serverRegionFilter"><option value="">全部可用区域</option></select></label><label>库存<select id="serverStockFilter"><option value="">全部库存状态</option><option value="available">有库存</option><option value="soldout">无库存</option></select></label></div><div class="server-market-summary" id="serverMarketSummary" aria-live="polite">正在读取真实可售规格…</div><div class="server-plan-grid" id="serverPlanList"><article class="server-skeleton"><i></i><i></i><i></i></article><article class="server-skeleton"><i></i><i></i><i></i></article></div></section><section class="server-instance-section"><div class="server-section-head"><div><span class="server-section-kicker">INSTANCE MANAGEMENT</span><h3>我的服务器</h3><p>只显示当前登录账号名下可核实的实例。</p></div></div><div class="server-instance-grid" id="serverInstanceList"><article class="server-skeleton"><i></i><i></i></article></div></section><section class="server-operations-grid"><article><span class="server-section-kicker">SECURITY FIRST</span><h3>安全与合规</h3><ul><li>实例归属与操作权限校验</li><li>高风险出站端口策略先确认后交付</li><li>重装、快照、电源操作留存审计</li><li>异常资源进入风控复核流程</li></ul></article><article><span class="server-section-kicker">SERVICE LIFECYCLE</span><h3>服务流程</h3><ol><li>选择区域与真实规格</li><li>核对配置、库存、周期和总价</li><li>创建订单并完成支付</li><li>验证付款并执行安全策略</li><li>自动开通，进入实例管理</li></ol></article></section><section class="server-live-readiness"><b>实时监控与在线终端</b><p>CPU、内存、磁盘、网络监控和在线终端仅在实例专属数据通道、安全会话与审计能力验证通过后开放。不会展示模拟数据，也不会向浏览器暴露宿主机管理员凭据。</p></section><dialog class="server-plan-dialog" id="serverPlanDialog"><div class="server-dialog-head"><div><span class="server-section-kicker">PLAN DETAILS</span><h3 id="serverPlanDialogTitle">服务器规格详情</h3></div><button type="button" id="closeServerPlanDialog" aria-label="关闭详情">×</button></div><div id="serverPlanDialogBody"></div><p class="server-dialog-footnote">未返回的配置和计费条款不作推测。下单前请核对服务区域、库存、计费周期与续费规则。</p></dialog></div>';
    const status=root.querySelector("#serverConsoleStatus"),feature=root.querySelector("#serverFeatureState"),plansRoot=root.querySelector("#serverPlanList"),instancesRoot=root.querySelector("#serverInstanceList"),summary=root.querySelector("#serverMarketSummary"),search=root.querySelector("#serverPlanSearch"),regionFilter=root.querySelector("#serverRegionFilter"),stockFilter=root.querySelector("#serverStockFilter");
    let catalogFeatures={},allPlans=[],allInstances=[];
    const priceText=plan=>plan.price?.currency==="USD"&&plan.price?.amount?"$"+plan.price.amount+(plan.price.period?" / "+plan.price.period:""):"价格待核实";
    const detailFields=plan=>[["区域",plan.region],["节点",plan.node],["可用区",plan.zone||plan.availabilityZone],["CPU / 计算",plan.cpu||plan.vcpu],["内存",plan.memory],["系统盘 / 数据盘",plan.disk||plan.capacity],["网络带宽",plan.bandwidth],["月度流量",plan.traffic],["计费价格",priceText(plan)],["库存",plan.stock],["商品状态",plan.status],["管理能力",Object.entries(plan.capabilities||{}).filter(([,v])=>v).map(([k])=>({power:"电源管理",reinstall:"重装系统",console:"控制台",snapshot:"快照",renew:"续费"}[k]||k)).join("、")||"暂未开放"]].filter(([,v])=>v!==undefined&&v!==null&&v!=="");
    const openDetails=plan=>{const dialog=root.querySelector("#serverPlanDialog"),title=root.querySelector("#serverPlanDialogTitle"),body=root.querySelector("#serverPlanDialogBody");title.textContent=String(plan.name||plan.id);body.replaceChildren();for(const [label,value] of detailFields(plan)){const row=serviceNode("div",{class:"server-detail-row"});row.append(serviceNode("span",{},label),serviceNode("b",{},typeof value==="object"?JSON.stringify(value):String(value)));body.append(row);}dialog.showModal();};
    const renderPlans=()=>{const q=search.value.trim().toLowerCase(),region=regionFilter.value,stock=stockFilter.value;const filtered=allPlans.filter(p=>{const text=[p.name,p.id,p.region,p.node,p.zone].join(" ").toLowerCase(),hasStock=p.stock===null||p.stock===undefined||Number(p.stock)>0;return (!q||text.includes(q))&&(!region||String(p.region||"")===region)&&(!stock||(stock==="available"?hasStock&&!["unavailable","sold_out","out_of_stock","disabled"].includes(String(p.status).toLowerCase()):!hasStock||["unavailable","sold_out","out_of_stock","disabled"].includes(String(p.status).toLowerCase())));});summary.textContent="已核实 "+allPlans.length+" 个规格 · 当前显示 "+filtered.length+" 个 · 价格币种 USD（仅以目录返回为准）";plansRoot.replaceChildren();if(!filtered.length){plansRoot.append(resourceCard("没有匹配的可售规格",allPlans.length?"请调整搜索或筛选条件。":"当前没有已核实的服务器商品目录，不会展示虚构配置、库存或价格。"));return;}for(const plan of filtered){const card=serviceNode("article",{class:"server-plan-card"}),top=serviceNode("div",{class:"server-plan-card-top"});top.append(serviceNode("span",{class:"server-plan-status"},plan.available?"目录标记可用":String(plan.status||"状态待确认")),serviceNode("span",{class:"server-plan-region"},String(plan.region||"区域待确认")));card.append(top,serviceNode("h4",{},String(plan.name||plan.id)),serviceNode("p",{class:"server-plan-description"},String(plan.description||"以服务商实时返回的配置为准。")));const specs=serviceNode("div",{class:"server-spec-grid"});for(const [label,value] of [["CPU",plan.cpu||plan.vcpu],["内存",plan.memory],["磁盘",plan.disk||plan.capacity],["网络 / 流量",plan.bandwidth||plan.traffic]])if(value!==undefined&&value!==null&&value!==""){const item=serviceNode("div",{});item.append(serviceNode("small",{},label),serviceNode("b",{},typeof value==="object"?JSON.stringify(value):String(value)));specs.append(item);}if(!specs.children.length)specs.append(serviceNode("small",{class:"server-spec-pending"},"详细硬件配置待服务目录返回"));card.append(specs);const price=serviceNode("div",{class:"server-price-row"});price.append(serviceNode("b",{class:"server-plan-price"},priceText(plan)),serviceNode("span",{},"价格与周期以实时目录为准"));card.append(price);const actions=serviceNode("div",{class:"server-plan-actions"}),details=serviceNode("button",{type:"button",class:"server-secondary"},"查看完整配置"),buy=serviceNode("button",{type:"button",class:"server-primary"},"选择此配置");details.addEventListener("click",()=>openDetails(plan));buy.disabled=!(catalogFeatures.orders&&catalogFeatures.catalogReady&&catalogFeatures.billingReady)||plan.available!==true||(plan.stock!==null&&plan.stock!==undefined&&Number(plan.stock)===0)||["unavailable","sold_out","out_of_stock","disabled"].includes(String(plan.status).toLowerCase());buy.addEventListener("click",async()=>{buy.disabled=true;buy.setAttribute("aria-busy","true");buy.textContent="正在创建订单…";status.textContent="正在为你创建订单，请勿重复提交。";try{const key=crypto.randomUUID();const result=await apiRequest("/api/v1/servers",{method:"POST",headers:{"Idempotency-Key":key},body:{planId:plan.id}});buy.textContent="订单已创建";status.textContent="订单已创建，等待支付与服务商履约。";toast("服务器订单已创建");if(result.order)status.textContent="订单 "+String(result.order.id||"")+" 已创建，等待支付与履约。";}catch(e){buy.textContent="暂不可购买";status.textContent=e.message||"订单创建失败，请稍后重试。";toast(e.message||"服务器订单暂不可用");}finally{buy.removeAttribute("aria-busy");buy.disabled=!(catalogFeatures.orders&&catalogFeatures.catalogReady&&catalogFeatures.billingReady)||plan.available!==true;}});actions.append(details,buy);card.append(actions);plansRoot.append(card);}};
    const renderInstances=()=>{instancesRoot.replaceChildren();if(!allInstances.length){instancesRoot.append(resourceCard("还没有云服务器实例","购买并完成真实开通后，实例会自动显示在这里。"));return;}for(const item of allInstances){const caps=item.capabilities||{},risk=item.risk||{},stateLabel=({pending_provision:"等待开通",active:"运行中",expiring:"即将到期",expired_frozen:"已冻结",reclaimed:"已回收"})[String(item.status||"")]||String(item.status||"状态待确认"),card=serviceNode("article",{class:"server-instance-card"}),head=serviceNode("div",{class:"server-instance-head"});head.append(serviceNode("span",{class:"server-instance-state "+(item.status==="active"?"is-active":"")},stateLabel),serviceNode("small",{},String(item.region||"区域未返回")));card.append(head,serviceNode("h4",{},String(item.name||item.hostname||item.id)),serviceNode("p",{class:"server-instance-id"},"实例编号："+String(item.id||"—")));const specs=serviceNode("div",{class:"server-instance-specs"});for(const [label,value] of [["CPU",item.cpu||item.vcpu],["内存",item.memory],["磁盘",item.disk||item.capacity],["公网 IP",item.publicIp||item.ipAddress],["系统",item.os],["到期时间",item.expiresAt]])if(value)specs.append(serviceNode("span",{},label+" · "+String(value)));card.append(specs,serviceNode("p",{class:"server-risk-note"},"安全策略："+(risk.egressHighRiskPortsBlocked===true?"高风险出站端口已限制":risk.egressHighRiskPortsBlocked===false?"出站策略待复核":"状态待核实")+" · 风控："+String(risk.abuseStatus||"状态待返回")));const actions=serviceNode("div",{class:"server-instance-actions"});for(const [key,label] of [["power","电源管理"],["reinstall","重装系统"],["console","控制台"],["snapshot","快照"],["renew","续费"]]){const button=serviceNode("button",{type:"button",class:"server-secondary"},label);button.disabled=!caps[key]||(key!=="renew"&&!catalogFeatures.provision);button.addEventListener("click",async()=>{button.disabled=true;button.setAttribute("aria-busy","true");const old=button.textContent;button.textContent=key==="renew"?"正在创建续费订单…":"正在提交…";status.textContent=label+"请求已提交，正在等待服务商确认。";try{const idem=crypto.randomUUID(),suffix=key==="renew"?"/renew":"/actions/"+key;const result=await apiRequest("/api/v1/servers/"+encodeURIComponent(item.id)+suffix,{method:"POST",headers:{"Idempotency-Key":idem},body:{}});button.textContent="已提交";toast(key==="renew"?"续费订单已提交":"操作请求已提交");if(result.result?.status)status.textContent="服务商返回状态："+String(result.result.status);}catch(e){button.textContent=old;status.textContent=e.message||"操作未完成。";toast(e.message||"操作未完成");}finally{button.removeAttribute("aria-busy");button.disabled=!caps[key]||(key!=="renew"&&!catalogFeatures.provision);}});actions.append(button);}card.append(actions);instancesRoot.append(card);}};
    const load=async()=>{status.textContent="正在同步真实规格、库存与本人实例…";try{const [catalog,owned]=await Promise.all([apiRequest("/api/v1/servers/plans"),apiRequest("/api/v1/servers")]);catalogFeatures=catalog.features||{};feature.textContent=catalogFeatures.orders?"订单服务已就绪":"服务目录只读 / 购买暂未开放";feature.classList.toggle("is-enabled",Boolean(catalogFeatures.orders));allPlans=Array.isArray(catalog.plans)?catalog.plans:[];allInstances=Array.isArray(owned.items)?owned.items:[];const regions=[...new Set(allPlans.map(p=>p.region).filter(Boolean))];regionFilter.replaceChildren(serviceNode("option",{value:""},"全部可用区域"));for(const r of regions)regionFilter.append(serviceNode("option",{value:String(r)},String(r)));renderPlans();renderInstances();status.textContent="目录同步完成 · "+new Date().toLocaleTimeString();}catch(e){status.textContent=e.message||"服务器目录暂不可用。";summary.textContent="当前无法读取实时服务目录";plansRoot.replaceChildren(resourceCard("服务器服务暂未就绪","不会显示模拟规格、库存、价格或开通状态。请稍后刷新。"));instancesRoot.replaceChildren(resourceCard("实例列表暂不可用","当前没有可确认的服务器实例。"));}};
    search.addEventListener("input",renderPlans);regionFilter.addEventListener("change",renderPlans);stockFilter.addEventListener("change",renderPlans);root.querySelector("#refreshServerConsole").addEventListener("click",()=>{status.textContent="已收到刷新指令，正在同步…";load();});root.querySelector("#closeServerPlanDialog").addEventListener("click",()=>root.querySelector("#serverPlanDialog").close());root.querySelector("#serverPlanDialog").addEventListener("click",event=>{if(event.target===event.currentTarget)event.currentTarget.close();});renderPlans();renderInstances();load();
  }
  async function loadSendingService(root){
    root.replaceChildren();
    const section=(cls)=>serviceNode("section",{class:cls});
    const overview=section("mail-send-overview"),top=serviceNode("div",{class:"mail-send-overview-top"}),quotaText=serviceNode("b",{},"今日已发 0 / 100 封"),planBadge=serviceNode("span",{class:"mail-send-plan"},"免费体验版"),channel=serviceNode("span",{class:"mail-send-channel"},"检查中");top.append(quotaText,planBadge,channel);
    const progress=serviceNode("div",{class:"mail-send-progress"}),bar=serviceNode("i",{});progress.append(bar);overview.append(top,progress);
    const dns=section("mail-send-panel"),authHeader=serviceNode("div",{class:"mail-send-heading"}),dnsTitle=serviceNode("b",{},"发信通道 DNS 认证"),refresh=serviceNode("button",{type:"button",class:"mail-send-text-button"},"刷新验证");authHeader.append(dnsTitle,refresh);const dnsSummary=serviceNode("p",{class:"mail-send-muted","role":"status","aria-live":"polite"},"正在读取当前发信通道所需记录…"),dnsRows=serviceNode("div",{class:"mail-send-dns-grid"}),diagnosticTitle=serviceNode("b",{class:"mail-send-diagnostic-title"},"自建直发诊断（不阻断其他发信通道）"),diagnosticRows=serviceNode("div",{class:"mail-send-dns-grid"});dns.append(authHeader,dnsSummary,dnsRows,diagnosticTitle,diagnosticRows);
    const domainPanel=section("mail-send-panel"),domainHead=serviceNode("div",{class:"mail-send-heading"});domainHead.append(serviceNode("b",{},"发信域名管理"),serviceNode("span",{class:"mail-send-muted"},"绑定本人域名，完成所有权与 DNS 认证后使用"));const domainInput=serviceNode("input",{type:"text",maxlength:"253",placeholder:"输入完整域名，例如 example.com",autocomplete:"off",autocapitalize:"none",spellcheck:"false"}),domainBind=serviceNode("button",{type:"button",class:"mail-send-secondary"},"绑定域名"),domainStatus=serviceNode("p",{class:"mail-send-muted","role":"status","aria-live":"polite"},"支持可自行修改 DNS 的本人二级域名或自定义域名；基础版最多 1 个，专业版最多 10 个。免费体验版仅可使用平台默认域名。"),domainRows=serviceNode("div",{class:"mail-send-records"}),domainRecords=serviceNode("pre",{class:"mail-send-code"},"绑定域名后会显示所有权 TXT 与所需 DNS 记录。"),domainForm=serviceNode("div",{class:"mail-send-domain-form"});domainForm.append(domainInput,domainBind);domainPanel.append(domainHead,domainForm,domainStatus,domainRows,domainRecords);
    const compose=section("mail-send-panel"),composeHead=serviceNode("div",{class:"mail-send-heading"});composeHead.append(serviceNode("b",{},"在线发信"),serviceNode("span",{class:"mail-send-muted"},"支持纯文本与 HTML"));compose.append(composeHead);
    const field=(label,attrs,placeholder)=>{const wrap=serviceNode("label",{class:"mail-send-field"});wrap.append(serviceNode("span",{},label));const input=serviceNode("input",attrs);if(placeholder)input.placeholder=placeholder;wrap.append(input);compose.append(wrap);return input;};
    const from=field("发件人邮箱",{type:"email",value:"Boss@lynli.me",autocomplete:"email"}),domainPicker=serviceNode("select",{"aria-label":"选择已验证发信域名"});compose.append(domainPicker);const to=field("收件人邮箱",{type:"email",required:"required",autocomplete:"email"}),subject=field("邮件主题",{type:"text",required:"required",maxlength:"180"},"请输入邮件主题");
    const mode=serviceNode("div",{class:"mail-send-mode"}),plain=serviceNode("button",{type:"button","aria-pressed":"true"},"纯文本"),html=serviceNode("button",{type:"button","aria-pressed":"false"},"HTML");mode.append(plain,html);const body=serviceNode("textarea",{rows:"7",maxlength:"200000",placeholder:"输入邮件正文"});compose.append(mode,body);
    const sendActions=serviceNode("div",{class:"mail-send-actions"}),sendButton=serviceNode("button",{type:"button",class:"mail-send-primary"},"发送邮件"),testButton=serviceNode("button",{type:"button",class:"mail-send-secondary"},"发送测试邮件");sendActions.append(sendButton,testButton);compose.append(sendActions);
    const apiPanel=section("mail-send-panel"),apiHead=serviceNode("div",{class:"mail-send-heading"});apiHead.append(serviceNode("b",{},"API Key 与调用示例"));const apiState=serviceNode("p",{class:"mail-send-muted"},"基础版 / 专业版开放 API Key 调用。");const apiButton=serviceNode("button",{type:"button",class:"mail-send-secondary"},"创建 API Key");const apiOutput=serviceNode("pre",{class:"mail-send-code"},"升级到基础版或专业版后可创建 API Key。密钥仅展示一次。");const curlButton=serviceNode("button",{type:"button",class:"mail-send-text-button"},"复制 cURL 示例");apiPanel.append(apiHead,apiState,apiButton,apiOutput,curlButton);
    const plans=section("mail-send-panel"),plansTitle=serviceNode("b",{},"套餐与配额"),planGrid=serviceNode("div",{class:"mail-send-plans"});plans.append(plansTitle,planGrid);
    const records=section("mail-send-panel"),recordsHead=serviceNode("div",{class:"mail-send-heading"});recordsHead.append(serviceNode("b",{},"最近发送记录"));const recordList=serviceNode("div",{class:"mail-send-records"});records.append(recordsHead,recordList);
    const docsFooter=section("mail-send-docs-footer"),docsButton=serviceNode("button",{type:"button",class:"mail-send-docs-link"},"API 文档");docsFooter.append(docsButton);
    const sendDialog=serviceNode("dialog",{class:"mail-api-doc-dialog"});sendDialog.innerHTML='<div class="mail-api-doc-head"><b data-send-confirm-title>确认发送</b><button type="button" data-send-close aria-label="关闭">×</button></div><div class="mail-api-doc-content"><section class="mail-api-doc-block"><b>发送信息</b><pre data-send-confirm-summary></pre></section></div><label class="mail-send-confirm-check"><input type="checkbox" data-send-confirm-check><span>我已确认收件地址正确，并已获得向该收件人发送邮件的授权。</span></label><p class="mail-api-doc-note">发送操作提交后无法撤回。SMTP 接收仅代表邮件服务器接受请求，不代表最终送达；请勿发送垃圾邮件、欺诈内容或未经同意的营销邮件。</p><div class="mail-api-doc-code"><button type="button" data-send-confirm-cancel>返回修改</button><button type="button" data-send-confirm-submit disabled>确认提交</button></div></div>';
    const docsDialog=serviceNode("dialog",{class:"mail-api-doc-dialog"});docsDialog.innerHTML='<div class="mail-api-doc-head"><b>发信服务 API 文档</b><button type="button" data-doc-close aria-label="关闭">×</button></div><label class="mail-api-doc-select">选择文档<select data-doc-select><option value="status">GET /api/v1/mail/status</option><option value="domains">GET /api/v1/mail/domains</option><option value="bindDomain">POST /api/v1/mail/domains</option><option value="verifyDomain">POST /api/v1/mail/domains/verify</option><option value="send">POST /api/v1/mail/send</option><option value="test">POST /api/v1/mail/test</option><option value="keys">POST /api/v1/mail/api-keys</option></select></label><div class="mail-api-doc-content" data-doc-content></div><div class="mail-api-doc-code"><pre data-doc-curl></pre><button type="button" data-doc-copy>一键复制 cURL</button></div><p class="mail-api-doc-note">免费体验版不开放 API Key；基础版与专业版支持创建 API Key。套餐升级暂不接入支付回调，需以平台实际开通状态为准。通道接受请求不等于最终送达。</p></div>';

    root.append(overview,dns,domainPanel,compose,apiPanel,plans,records,docsFooter,sendDialog,docsDialog);
    let snapshot={ready:false,sendReady:false,statusPending:true,channelMessage:"状态同步中，页面内容已先行展示。",plans:[{id:"free",name:"免费体验版",priceUsd:0,currency:"USD",daily:100,monthly:1000,api:false,retentionDays:7},{id:"basic",name:"基础版（个人/小站）",priceUsd:1.49,currency:"USD",daily:300,monthly:5000,api:true,retentionDays:7},{id:"pro",name:"专业版（业务/通知）",priceUsd:4.49,currency:"USD",daily:1000,monthly:25000,api:true,retentionDays:30}],plan:{id:"free",name:"免费体验版",daily:100,monthly:1000,api:false},quota:{sentToday:0,dailyLimit:100,sentMonth:0,monthlyLimit:1000},dns:{},records:[]},htmlMode=false,apiKey="";
    const copy=async value=>{try{await navigator.clipboard.writeText(value);toast("已复制");}catch{toast("复制失败，请手动选择复制");}};
    const docSelect=docsDialog.querySelector("[data-doc-select]"),docContent=docsDialog.querySelector("[data-doc-content]"),docCurl=docsDialog.querySelector("[data-doc-curl]");
    const docSpecs={
      status:{method:"GET",path:"/api/v1/mail/status",headers:"Authorization: Bearer YOUR_API_KEY（基础版/专业版）；或使用小程序登录态 X-SafeW-Init-Data。",params:"Query：refresh=1 可强制刷新 DNS / 网络检测；无 JSON 请求体。",response:'{ "ready": false, "sendReady": false, "transport": "worker_email", "channelStatus": "hosted_send_receipt_pending", "channels": { "worker_email": { "configured": true, "ready": false, "dnsRequirements": { "verified": true } }, "self_host_smtp": { "diagnostics": { "egressTcp25": false, "dns": { "ptr": false } } } } }',curl:"curl -X GET 'https://dns.lynli.me:8443/api/v1/mail/status' -H 'Authorization: Bearer YOUR_API_KEY'"},
      domains:{method:"GET",path:"/api/v1/mail/domains",headers:"X-SafeW-Init-Data：当前小程序登录态。域名管理仅允许账号登录，不接受 Bearer API Key。",params:"无请求参数。返回当前账号绑定的发信域名、所有权状态、DNS 验证状态与所需记录。",response:'{ "items": [{ "domain": "example.com", "status": "dns_pending", "ownershipVerified": true, "requiredRecords": [] }] }',curl:"curl -X GET 'https://dns.lynli.me:8443/api/v1/mail/domains' -H 'X-SafeW-Init-Data: YOUR_MINI_APP_INIT_DATA'"},
      bindDomain:{method:"POST",path:"/api/v1/mail/domains",headers:"X-SafeW-Init-Data：当前小程序登录态；Content-Type: application/json。",params:'JSON：{ "domain": "example.com" }。基础版最多绑定 1 个自定义域名，专业版最多 10 个；需能修改该域名 DNS。',response:'{ "item": { "domain": "example.com", "status": "ownership_pending", "txtName": "_qtdns-mail-verify", "txtValue": "qtdns-mail-verify=…" } }',curl:"curl -X POST 'https://dns.lynli.me:8443/api/v1/mail/domains' -H 'X-SafeW-Init-Data: YOUR_MINI_APP_INIT_DATA' -H 'Content-Type: application/json' -d '{\"domain\":\"example.com\"}'"},
      verifyDomain:{method:"POST",path:"/api/v1/mail/domains/verify",headers:"X-SafeW-Init-Data：当前小程序登录态；Content-Type: application/json。",params:'JSON：{ "domain": "example.com" }。先验证 _qtdns-mail-verify TXT 所有权，再按当前发信通道核验所需 MX、SPF、DKIM、DMARC。A、PTR、TCP 25 仅用于自建直发诊断，不阻断平台邮件通道。',response:'{ "item": { "domain": "example.com", "ownershipVerified": true, "status": "dns_pending", "channelDns": { "mx": false, "spf": false, "dkim": false, "dmarc": false }, "selfHostDiagnostics": { "a": false, "ptr": false, "tcp25": false } } }',curl:"curl -X POST 'https://dns.lynli.me:8443/api/v1/mail/domains/verify' -H 'X-SafeW-Init-Data: YOUR_MINI_APP_INIT_DATA' -H 'Content-Type: application/json' -d '{\"domain\":\"example.com\"}'"},
      send:{method:"POST",path:"/api/v1/mail/send",headers:"Authorization: Bearer YOUR_API_KEY；Idempotency-Key: 每次逻辑发送使用唯一且稳定的 16–128 位键；Content-Type: application/json。",params:'JSON：{ "from": "Boss@lynli.me", "to": "recipient@example.com", "subject": "通知标题", "text": "邮件正文" }；也可提供 html。',response:'{ "record": { "queueId": "Q123456", "accepted": true, "status": "accepted" }, "replayed": false }',curl:"curl -X POST 'https://dns.lynli.me:8443/api/v1/mail/send' -H 'Authorization: Bearer YOUR_API_KEY' -H 'Idempotency-Key: replace-with-stable-unique-key' -H 'Content-Type: application/json' -d '{\\\"from\\\":\\\"Boss@lynli.me\\\",\\\"to\\\":\\\"recipient@example.com\\\",\\\"subject\\\":\\\"通知标题\\\",\\\"text\\\":\\\"邮件正文\\\"}'"},
      test:{method:"POST",path:"/api/v1/mail/test",headers:"与发送请求相同：Authorization、Idempotency-Key、Content-Type。登录态也可通过小程序身份验证。",params:'JSON：{ "from": "Boss@lynli.me", "to": "recipient@example.com", "subject": "测试邮件", "text": "这是一封测试邮件" }。调用会真实尝试发送，请勿用于无授权收件人。',response:'{ "record": { "queueId": "Q123456", "accepted": true, "status": "accepted" }, "replayed": false }',curl:"curl -X POST 'https://dns.lynli.me:8443/api/v1/mail/test' -H 'Authorization: Bearer YOUR_API_KEY' -H 'Idempotency-Key: replace-with-stable-unique-key' -H 'Content-Type: application/json' -d '{\\\"from\\\":\\\"Boss@lynli.me\\\",\\\"to\\\":\\\"recipient@example.com\\\",\\\"subject\\\":\\\"测试邮件\\\",\\\"text\\\":\\\"测试内容\\\"}'"},
      keys:{method:"POST",path:"/api/v1/mail/api-keys",headers:"小程序登录态：X-SafeW-Init-Data；该路径不接受已创建的 Bearer API Key 代替账号登录。",params:"无请求参数与 JSON 请求体。仅基础版、专业版可创建；免费体验版返回 403 MAIL_API_KEY_PLAN_REQUIRED。",response:'{ "item": { "id": "key-id", "key": "qtmail_…", "createdAt": "2026-12-20T00:00:00.000Z" } }（密钥仅展示一次，请立即安全保存）',curl:"curl -X POST 'https://dns.lynli.me:8443/api/v1/mail/api-keys' -H 'X-SafeW-Init-Data: YOUR_MINI_APP_INIT_DATA'"}
    };
    const renderDoc=()=>{const d=docSpecs[docSelect.value];docContent.replaceChildren();for(const [label,value] of [["请求头",d.headers],["参数",d.params],["响应示例",d.response]]){const block=serviceNode("section",{class:"mail-api-doc-block"});block.append(serviceNode("b",{},label),serviceNode("pre",{},value));docContent.append(block);}const body=docSelect.value==="test"?{from:"Boss@lynli.me",to:"recipient@example.com",subject:"测试邮件",text:"测试内容"}:{from:"Boss@lynli.me",to:"recipient@example.com",subject:"通知标题",text:"邮件正文"};docCurl.textContent=(docSelect.value==="send"||docSelect.value==="test")?d.curl.replace(/ -d .*/," -d "+JSON.stringify(body)):d.curl;};
    docsButton.addEventListener("click",()=>{renderDoc();docsDialog.showModal();});docsDialog.querySelector("[data-doc-close]").addEventListener("click",()=>docsDialog.close());docSelect.addEventListener("change",renderDoc);docsDialog.querySelector("[data-doc-copy]").addEventListener("click",()=>copy(docCurl.textContent));docsDialog.addEventListener("click",e=>{if(e.target===docsDialog)docsDialog.close();});
    const renderDomainBindings=async()=>{domainRows.replaceChildren();let items=[];try{const result=await apiRequest("/api/v1/mail/domains");items=result.items||[];}catch(e){domainStatus.textContent=e.message||"域名列表暂时不可用。";}if(!items.length)domainRows.append(serviceNode("p",{class:"mail-send-muted"},"尚未绑定自定义发信域名。"));for(const item of items){if(item.requiredRecords)domainRecords.textContent=item.requiredRecords.map(x=>x.type+"  "+x.name+"."+item.domain+"\n"+x.content).join("\n\n")+"\n\nA、PTR、TCP 25 仅用于自建直发诊断；平台邮件通道按实际显示的认证记录判断。";else if(item.txtValue)domainRecords.textContent="TXT  "+item.txtName+"."+item.domain+"\n"+item.txtValue+"\n\n完成所有权验证后，将显示目标 DNS 记录。";const row=serviceNode("article",{class:"mail-send-record"}),title=serviceNode("b",{},item.domain),state=serviceNode("span",{class:"mail-send-record-state"},item.status==="verified"?"认证通过":item.status==="dns_pending"?"DNS 待完善":"待所有权验证");row.append(title,state);const verify=serviceNode("button",{type:"button",class:"mail-send-text-button"},"重新验证");verify.addEventListener("click",async()=>{verify.disabled=true;verify.textContent="验证中…";try{const result=await apiRequest("/api/v1/mail/domains/verify",{method:"POST",body:{domain:item.domain}});const v=result.item||{};domainStatus.textContent=v.message||"验证结果已更新。";if(v.records){const summary=Object.entries(v.dns||{}).map(([k,ok])=>k.toUpperCase()+"："+(ok?"通过":"未通过")).join(" · ");domainStatus.textContent+=" "+summary;}if(v.requiredRecords)domainRecords.textContent=v.requiredRecords.map(x=>x.type+"  "+x.name+"."+v.domain+"\n"+x.content).join("\n\n")+"\n\nA、PTR、TCP 25 仅用于自建直发诊断；平台邮件通道按实际显示的认证记录判断。";await renderDomainBindings();await refreshStatus(false);}catch(e){domainStatus.textContent=e.message||"验证未完成，请稍后重试。";}finally{verify.disabled=false;verify.textContent="重新验证";}});row.append(verify);domainRows.append(row);}}
    const render=()=>{
      const q=snapshot?.quota||{},plan=snapshot?.plan||{name:"免费体验版",daily:100,monthly:1000};const senderDomains=Array.isArray(snapshot?.sendingDomains)?snapshot.sendingDomains:[];domainPicker.replaceChildren();for(const domain of senderDomains){const option=serviceNode("option",{value:domain},domain);domainPicker.append(option);}const selectedDomain=senderDomains.includes(String(from.value||"").split("@")[1])?String(from.value).split("@")[1]:senderDomains[0]||"lynli.me";if(senderDomains.length){domainPicker.value=selectedDomain;from.value=(String(from.value||"Boss").split("@")[0]||"Boss")+"@"+selectedDomain;}else{domainPicker.append(serviceNode("option",{value:"lynli.me"},"lynli.me"));domainPicker.value="lynli.me";}quotaText.textContent="今日已发 "+Number(q.sentToday||0)+" / "+Number(q.dailyLimit||plan.daily||100)+" 封";planBadge.textContent=plan.name||"免费体验版";channel.textContent=snapshot?.sendReady===true&&snapshot?.ready===true?"已就绪":"尚未就绪 · "+(snapshot?.channelMessage||"等待 DNS 与网络验证");channel.classList.toggle("is-ready",Boolean(snapshot?.ready));bar.style.width=Math.min(100,100*Number(q.sentToday||0)/Math.max(1,Number(q.dailyLimit||100)))+"%";
      dnsRows.replaceChildren();diagnosticRows.replaceChildren();const channelDns=snapshot?.channels?.worker_email?.configured?snapshot.channels.worker_email.dnsRequirements:snapshot?.channels?.http_mail_api?.configured?snapshot.channels.http_mail_api.dnsRequirements:null;const required=channelDns?.records||[];dnsSummary.textContent=snapshot?.statusPending?"正在读取发信通道认证状态…":channelDns?.verified?"当前平台发信通道所需 MX、SPF、DKIM、DMARC 记录均已验证。A、PTR 与 TCP 25 仅属于自建直发诊断。":channelDns?"当前发信通道 DNS 尚未验证；请按下方记录完成认证。":"当前未配置外部发信通道；下方自建直发项目仅作诊断。";for(const item of required){const row=serviceNode("article",{class:"mail-send-dns-row"}),ok=item.verified===true;row.append(serviceNode("div",{class:"mail-send-dns-top"},item.purpose||item.type),serviceNode("span",{class:"mail-send-dns-state "+(ok?"is-good":"")},ok?"已验证":"待验证"),serviceNode("code",{},item.type+"  "+item.name),serviceNode("small",{class:"mail-send-muted"},ok?"平台发信通道认证记录已通过。":"记录尚未通过验证。"));dnsRows.append(row);}const self=snapshot?.channels?.self_host_smtp?.diagnostics||{},selfDns=self.dns||snapshot?.dns||{};for(const [label,ok] of [["A 记录",selfDns.a===true],["SPF",selfDns.spf===true],["DKIM",selfDns.dkim===true],["DMARC",selfDns.dmarc===true],["PTR 反向解析",selfDns.ptr===true],["TCP 25 出站",self.egressTcp25===true],["本机 SMTP",self.localSmtp===true]]){const row=serviceNode("article",{class:"mail-send-dns-row"});row.append(serviceNode("div",{class:"mail-send-dns-top"},label),serviceNode("span",{class:"mail-send-dns-state "+(ok?"is-good":"")},ok?"通过":"未通过"),serviceNode("small",{class:"mail-send-muted"},"仅用于自建直发通道诊断，不影响平台邮件通道。"));diagnosticRows.append(row);}
      planGrid.replaceChildren();for(const item of snapshot?.plans||[]){const card=serviceNode("article",{class:"mail-send-plan-card"});card.append(serviceNode("b",{},item.name),serviceNode("strong",{},"$"+Number(item.priceUsd??({free:0,basic:1.49,pro:4.49}[item.id]??0)).toFixed(2)+" / 月"),serviceNode("span",{},"每日 "+item.daily+" 封 · 每月 "+item.monthly+" 封"),serviceNode("small",{},item.api?"支持 API Key · "+item.retentionDays+" 天记录":"小程序在线发信 · 基础认证状态"));if(item.id===plan.id)card.classList.add("is-current");planGrid.append(card);}
      recordList.replaceChildren();const rows=snapshot?.records||[];if(!rows.length)recordList.append(serviceNode("p",{class:"mail-send-muted"},"暂无发送记录。"));for(const item of rows){const row=serviceNode("article",{class:"mail-send-record"}),label=item.status==="accepted"?"SMTP 已接收":item.status==="failed"?"发送失败":item.status==="rejected"?"收件方拒绝":item.status==="sending"?"发送中":"已限流";row.append(serviceNode("b",{},item.recipient||"收件人已脱敏"),serviceNode("span",{class:"mail-send-record-state"},label),serviceNode("small",{},new Date(item.createdAt).toLocaleString()+" · "+(item.queueId||item.errorReason||item.errorCode||"无队列编号")));recordList.append(row);}
      const apiAllowed=Boolean(plan.api);apiButton.disabled=!apiAllowed;apiButton.textContent=apiAllowed?"创建 API Key":"升级至基础版或专业版后可创建";sendButton.disabled=!(snapshot?.sendReady===true&&snapshot?.ready===true);testButton.disabled=!(snapshot?.channels?.worker_email?.configured===true&&snapshot?.channels?.worker_email?.dnsRequirements?.verified===true||snapshot?.channels?.http_mail_api?.configured===true&&snapshot?.channels?.http_mail_api?.dnsRequirements?.verified===true||snapshot?.channels?.self_host_smtp?.diagnostics?.networkReady===true);
    };
    const refreshStatus=async(force=true)=>{refresh.disabled=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);try{snapshot=await apiRequest("/api/v1/mail/status"+(force?"?refresh=1":""),{signal:controller.signal});snapshot.statusPending=false;render();}catch(e){snapshot={...snapshot,statusPending:false,ready:false,sendReady:false,channelMessage:e.name==="AbortError"?"状态检测超时，已保留套餐与配额；可稍后刷新。":"状态暂不可用，已保留当前页面内容。"};channel.textContent=snapshot.channelMessage;sendButton.disabled=testButton.disabled=true;}finally{clearTimeout(timer);refresh.disabled=false;}};
    const sendMail=async(isTest)=>{const value=body.value.trim();if(!to.value.trim()||!subject.value.trim()||!value)return toast("请填写收件人、主题和正文");const button=isTest?testButton:sendButton;button.disabled=true;button.textContent="提交中…";try{const payload={from:from.value.trim(),to:to.value.trim(),subject:subject.value.trim(),...(htmlMode?{html:value,text:value.replace(/<[^>]*>/g," ")}:{text:value})};const result=await apiRequest(isTest?"/api/v1/mail/test":"/api/v1/mail/send",{method:"POST",headers:{"Idempotency-Key":crypto.randomUUID()},body:payload});toast(result.record?.accepted?"SMTP 已接收，正在等待外部投递":"未获得 SMTP 接收确认，未标记为送达");await refreshStatus(false);}catch(e){toast(e.message||"发送未完成");await refreshStatus(false);}finally{button.textContent=isTest?"发送测试邮件":"发送邮件";button.disabled=!(snapshot?.sendReady===true&&snapshot?.ready===true);}};
    plain.addEventListener("click",()=>{htmlMode=false;plain.setAttribute("aria-pressed","true");html.setAttribute("aria-pressed","false");});html.addEventListener("click",()=>{htmlMode=true;html.setAttribute("aria-pressed","true");plain.setAttribute("aria-pressed","false");});
    domainPicker.addEventListener("change",()=>{const prefix=String(from.value||"Boss@lynli.me").split("@")[0]||"Boss";from.value=prefix+"@"+domainPicker.value;});
    domainBind.addEventListener("click",async()=>{const domain=domainInput.value.trim().toLowerCase();if(!domain)return toast("请先输入完整域名");domainBind.disabled=true;domainBind.textContent="提交中…";try{const result=await apiRequest("/api/v1/mail/domains",{method:"POST",body:{domain}});const item=result.item||{};domainStatus.textContent="已创建域名验证记录。请在 DNS 添加 TXT：主机记录 "+item.txtName+"."+item.domain+"，记录值 "+item.txtValue+"。添加后点击“重新验证”。";domainRecords.textContent="TXT  "+item.txtName+"."+item.domain+"\n"+item.txtValue;await copy(item.txtValue);await renderDomainBindings();}catch(e){domainStatus.textContent=e.message||"域名绑定未完成。";}finally{domainBind.disabled=false;domainBind.textContent="绑定域名";}});
    let pendingSendIsTest=false;const confirmCheck=sendDialog.querySelector("[data-send-confirm-check]"),confirmSubmit=sendDialog.querySelector("[data-send-confirm-submit]");const openSendConfirm=isTest=>{const value=body.value.trim();if(!to.value.trim()||!subject.value.trim()||!value)return toast("请填写收件人、主题和正文");pendingSendIsTest=isTest;sendDialog.querySelector("[data-send-confirm-title]").textContent=isTest?"确认发送测试邮件":"确认发送邮件";sendDialog.querySelector("[data-send-confirm-summary]").textContent="发件人："+from.value.trim()+"\n收件人："+to.value.trim()+"\n主题："+subject.value.trim()+"\n内容类型："+(htmlMode?"HTML + 纯文本备用":"纯文本")+"\n正文预览："+value.slice(0,500)+(value.length>500?"…":"");confirmCheck.checked=false;confirmSubmit.disabled=true;sendDialog.showModal();};confirmCheck.addEventListener("change",()=>{confirmSubmit.disabled=!confirmCheck.checked;});confirmSubmit.addEventListener("click",()=>{if(!confirmCheck.checked)return;sendDialog.close();void sendMail(pendingSendIsTest);});sendDialog.querySelector("[data-send-close]").addEventListener("click",()=>sendDialog.close());sendDialog.querySelector("[data-send-confirm-cancel]").addEventListener("click",()=>sendDialog.close());sendDialog.addEventListener("click",e=>{if(e.target===sendDialog)sendDialog.close();});
    refresh.addEventListener("click",()=>refreshStatus(true));sendButton.addEventListener("click",()=>openSendConfirm(false));testButton.addEventListener("click",()=>openSendConfirm(true));
    apiButton.addEventListener("click",async()=>{apiButton.disabled=true;try{const result=await apiRequest("/api/v1/mail/api-keys",{method:"POST",body:{}});apiKey=result.item.key;apiOutput.textContent=apiKey+"\n请立即复制保存，此密钥只显示一次。";apiState.textContent="API Key 已创建，请妥善保管。";await copy(apiKey);}catch(e){apiState.textContent=e.message||"当前套餐暂不可创建 API Key。";}finally{apiButton.disabled=!snapshot?.plan?.api;}});
    curlButton.addEventListener("click",()=>copy("curl -X POST https://dns.lynli.me:8443/api/v1/mail/send \
  -H 'Authorization: Bearer YOUR_API_KEY' \
  -H 'Idempotency-Key: replace-with-a-stable-unique-key' \
  -H 'Content-Type: application/json' \
  -d '{\"from\":\"Boss@lynli.me\",\"to\":\"recipient@example.com\",\"subject\":\"通知标题\",\"text\":\"邮件正文\"}'"));
    render();
    void renderDomainBindings();
    void refreshStatus(false);
  }
  const automationServiceMeta={
    ssl:{title:"证书管理",kind:"ssl",pending:"证书申请与自动续期暂未开启。",empty:"暂无证书记录",action:"申请证书"},
    sites:{title:"站点部署",kind:"site",pending:"站点部署能力暂未开启。",empty:"暂无站点部署记录",action:"创建站点"},
    sending:{title:"发信通道",kind:"sending",pending:"发信通道尚未完成验证，测试发送暂不可用。",empty:"暂无发送记录",action:"测试发送"},
    monitoring:{title:"巡检规则",kind:"monitoring",pending:"自动巡检与通知规则暂未开启。",empty:"暂无监控记录",action:"新增监控规则"}
  };
  async function loadAutomationService(key,root){
    if(key==="sending"){await loadSendingService(root);return;}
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
    const featureItems=key==="sites"?[["模板站点","选择现成页面样式，绑定本人域名后发布。"],["静态页面","上传或维护静态页面内容。"],["跳转页面","设置访问跳转目标并查看生效状态。"]]:key==="monitoring"?[["域名到期","提前检查域名有效期与续期提醒。"],["解析变化","巡检 NS、A、CNAME、MX 与 TXT 变化。"],["网页状态","检查 HTTP 可用性与异常响应。"],["证书有效期","跟踪证书到期时间与状态变化。"]]:key==="ssl"?[["本人域名","仅为本人名下且状态正常的域名申请。"],["到期提醒","查看有效期、续期状态与历史记录。"]]:[["发信域名","查看发信域名与认证状态。"],["测试发送","通道验证通过后，发送单次测试并记录结果。"]];
    featureItems.forEach(([title,desc])=>{const item=serviceNode("article",{class:"automation-feature"});item.append(serviceNode("b",{},title),serviceNode("p",{},desc));features.append(item);});
    const rules=serviceNode("section",{class:"automation-rule-note"});
    const ruleText=key==="ssl"?"证书签发、验证与续期均以真实服务结果为准；当前未开放时不会显示为已签发。":key==="sites"?"部署状态只读取真实发布记录；当前能力未开放，不会生成虚假的部署结果。":key==="sending"?"认证通过后可进行单次测试发送；测试结果与发送记录按实际回执展示。":"异常只向本人发送提醒，不会自动修改你的域名或解析记录。";
    rules.append(serviceNode("b",{},meta.title+"说明"),serviceNode("p",{},ruleText));
    root.append(overview,features,toolbar,status,list,rules);
    let rows=[];
    const labels={active:"正常",pending:"待处理",pending_verification:"待验证",processing:"处理中",failed:"失败",expired:"已到期",disabled:"已停用",deployed:"已部署",succeeded:"已完成"};
    const render=()=>{list.replaceChildren();const q=search.value.trim().toLowerCase(),st=filter.value;const shown=rows.filter(x=>{const value=String(x.status||"pending");const matches= !st||value===st||(st==="pending"&&["pending_verification","pending_dns","queued"].includes(value))||(st==="processing"&&["running","checking"].includes(value));return matches&&(!q||(String(x.domain||x.resource||x.name||"")+" "+String(x.summary||x.subject||"")+" "+String(x.id||"")).toLowerCase().includes(q));});for(const item of shown){const card=serviceNode("article",{class:"automation-record"});const head=serviceNode("div",{class:"automation-record-head"});head.append(serviceNode("b",{},String(item.domain||item.resource||item.name||"服务记录")),serviceNode("span",{class:"automation-state-badge "+(item.status==="active"||item.status==="succeeded"||item.status==="deployed"?"is-success":"is-pending")},labels[item.status]||"状态待更新"));card.append(head,serviceNode("p",{},String(item.summary||item.subject||item.description||"记录状态以服务端最新结果为准。")));const metaLine=[item.expiresAt?"到期："+new Date(item.expiresAt).toLocaleString():"",item.updatedAt?"更新："+new Date(item.updatedAt).toLocaleString():"",item.createdAt?"创建："+new Date(item.createdAt).toLocaleString():""].filter(Boolean).join(" · ");if(metaLine)card.append(serviceNode("small",{},metaLine));list.append(card);}if(!shown.length)list.append(serviceNode("div",{class:"automation-empty"},rows.length?"没有符合条件的记录。":meta.empty));};
    const refreshRows=async()=>{refresh.disabled=true;status.textContent="正在同步最新状态…";try{const data=await apiRequest("/api/v1/automation/"+key);rows=Array.isArray(data.items)?data.items:[];const ready=data.ready===true;badge.textContent=ready?"已就绪":"待开启";badge.classList.toggle("is-success",ready);badge.classList.toggle("is-pending",!ready);overview.querySelector(".automation-overview-copy").textContent=data.notice||meta.pending;action.disabled=!ready||data.actionAvailable!==true;action.onclick=async()=>{if(key!=="sending"||action.disabled)return;action.disabled=true;action.textContent="发送测试中…";try{const result=await apiRequest("/api/v1/automation/sending/test",{method:"POST",body:{}});toast(result.result?.success?"测试发送已确认":"测试发送未完成");await refreshRows();}catch(e){toast(e.message||"测试发送未完成");}finally{action.textContent=meta.action;action.disabled=!ready||data.actionAvailable!==true;}};if(key==="sending"&&data.sendingDomain)overview.append(serviceNode("small",{class:"automation-domain"},"发信域名："+data.sendingDomain));status.textContent=(ready?"服务状态已更新。":"当前服务暂未开放。")+" · "+rows.length+" 条记录";render();}catch(e){rows=[];status.textContent=e.message||"服务状态暂时无法读取，请稍后刷新。";render();}finally{refresh.disabled=false;}};
    search.addEventListener("input",render);filter.addEventListener("change",render);refresh.addEventListener("click",refreshRows);
    refreshRows();
  }

  if(automationServiceMeta[initialPage])loadAutomationService(initialPage,$("#"+initialPage+"Content"));
  if(initialPage==="storage")loadStorageConsole($("#storageContent"));
  if(initialPage==="servers")loadServerConsole($("#serversContent"));
  async function openService(key){
    if(key==="mail"){window.location.assign("/mail/");return;}if(key==="sending"){window.location.assign("/mail/#sending");return;}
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
          <div class="subpage-hero"><button class="subpage-back" type="button" data-subpage-back>‹ 返回上一页</button><div class="subpage-hero-copy"><span class="subpage-eyebrow">QT DNS · 域名权益</span><h2>免费二级域名</h2><p>选基础池、填前缀，实时校验，领取后即可管理解析。</p><div class="subpage-tags"><span>免费领取</span><span>实时校验</span><span>支持解析</span><span>期限可升级</span></div></div><div class="subpage-hero-mark">.DNS</div></div>
          <section class="subpage-status-grid" aria-label="当前领取资格"><div class="subpage-stat"><small>普通领取次数</small><b id="claimCreditValue">读取中</b></div><div class="subpage-stat"><small>永久领取次数</small><b id="permanentClaimCreditValue">读取中</b></div><div class="subpage-stat"><small>当前积分</small><b id="claimPointsValue">读取中</b></div><div class="subpage-stat"><small>群核验状态</small><b id="claimMembershipValue">核验中</b></div></section>
          <div class="subpage-gate" id="claimGateMessage" role="status" aria-live="polite"><span id="claimGateText">正在确认领取资格…</span><div class="subpage-gate-actions" id="claimGateActions"><button type="button" id="refreshClaimStatus">刷新状态</button></div></div>
          <section class="subpage-section"><div class="subpage-section-heading"><div><span>简单四步</span><h3>领取流程</h3></div><small>清晰 · 快捷 · 可追踪</small></div><div class="subpage-steps"><div><i>01</i><b>选择基础池</b><small>挑选域名后缀</small></div><div><i>02</i><b>输入前缀</b><small>自定义名称</small></div><div><i>03</i><b>实时校验</b><small>确认可用状态</small></div><div><i>04</i><b>确认领取</b><small>查看领取结果</small></div></div></section>
          <section class="subpage-section subpage-claim-card"><div class="subpage-section-heading"><div><span>DOMAIN CLAIM</span><h3>创建你的专属域名</h3></div><span class="subpage-live-pill"><i></i>在线校验</span></div>
            <div class="subpage-field-heading"><label>选择基础池</label><button type="button" id="refreshClaimPools" class="subpage-inline-action">刷新列表</button></div>
            <div class="subpage-pool-grid" id="claimPoolGrid">${poolCatalog.map((suffix,i)=>`<button type="button" class="subpage-pool ${i===0?'selected':''}" data-pool="${suffix}" aria-pressed="${i===0?'true':'false'}"><span class="subpage-pool-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg></span><span class="subpage-pool-name">${suffix.slice(1)}</span><small data-pool-state>${activePools.includes(suffix)?'已开放':'状态同步中'}</small><b class="subpage-pool-check">✓</b></button>`).join('')}</div>
            <div class="subpage-field-heading"><label for="claimPrefixInput">设置域名前缀</label><span class="subpage-field-tip">1–63 位 · 字母、数字或连字符</span></div>
            <div class="subpage-prefix-wrap"><input id="claimPrefixInput" type="text" maxlength="63" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="例如：my-project"><button type="button" id="clearClaimPrefix" aria-label="清空前缀">清空</button></div>
            <div class="subpage-field-heading"><label for="claimDurationMode">使用期限</label><span class="subpage-field-tip">永久领取需消耗 1 次永久次数</span></div><select id="claimDurationMode" class="subpage-duration-select"><option value="standard">普通期限（使用普通领取资格）</option><option value="permanent">永久使用（消耗 1 次永久次数）</option></select>
            <div class="subpage-domain-preview"><small>完整域名预览</small><strong id="claimDomainPreview">选择基础池并输入前缀</strong><button type="button" id="copyClaimPreview" disabled>复制</button></div>
            <div class="subpage-validation" id="claimValidationState" data-state="idle" role="status" aria-live="polite"><i></i><span>输入前缀后将自动检查格式、保留词与占用状态。</span></div>
            <button type="button" class="subpage-primary-button" id="submitSubdomainClaim" disabled>立即领取</button><p class="subpage-disabled-reason" id="claimDisabledReason">正在读取可领取基础池…</p>
          </section>
          <section class="subpage-section"><div class="subpage-section-heading"><div><span>MY DOMAINS</span><h3>我的领取记录</h3></div><button type="button" id="refreshClaimRecords" class="subpage-inline-action">刷新记录</button></div><div class="subpage-record-toolbar"><label class="subpage-search"><span>⌕</span><input id="claimRecordSearch" type="search" placeholder="搜索完整域名或基础池" aria-label="搜索领取记录"></label><select id="claimRecordFilter" aria-label="筛选领取记录"><option value="all">全部状态</option><option value="active">正常</option><option value="frozen">冻结</option><option value="reclaimed">已回收</option></select></div><div id="claimRecordsState" class="subpage-record-state" role="status" aria-live="polite">正在读取领取记录…</div><div class="subpage-record-list" id="claimRecordList"><div class="subpage-record-skeleton"></div><div class="subpage-record-skeleton"></div></div></section>
          <section class="subpage-section subpage-rules"><div class="subpage-section-heading"><div><span>HELP & RULES</span><h3>领取规则与说明</h3></div></div>
            <details open><summary>领取规则</summary><p>首次在指定群内完成签到，可获得 1 次免费领取资格。选择开放的基础池并填写自定义前缀即可申请；系统保留词、格式不合规或已被使用的前缀无法领取。</p></details>
            <details><summary>期限与升级</summary><p>普通领取初始有效期 30 天；正常使用满 7 天自动升级至 60 天；有效关注且群成员身份满 30 天升级至 90 天。也可选择永久使用，永久领取每次消耗 1 次独立永久次数；永久次数由管理员发放，永久域名不参与普通期限到期回收。</p></details>
            <details><summary>积分权益</summary><p>在晴天交流群内每日签到可获得 +10 积分；300 积分可兑换 90 天，500 积分可兑换 180 天。</p></details>
            <details><summary>冻结与回收</summary><p>退出任一受监控群后，域名将立即冻结；24 小时内恢复群成员身份可解冻，超过 24 小时未恢复将自动回收并释放前缀。</p></details>
            <details><summary>使用规范</summary><p>仅限合法合规用途。禁止钓鱼、诈骗、仿冒、恶意程序及其他违规行为；违规域名可能被冻结或回收。</p></details>
            <div class="subpage-support"><span>需要帮助？</span><b>官方客服 平台客服入口</b></div>
          </section><p class="subpage-safety-note">请遵守相关法律法规与平台规则，妥善保管账号信息。域名状态与有效期以页面实时记录为准。</p>
          <dialog class="record-dialog subpage-success-dialog" id="claimSuccessDialog"><div class="subpage-success-content"><div class="subpage-success-icon">✓</div><span class="subpage-success-kicker">申请已受理</span><h3>域名领取结果</h3><strong id="claimSuccessDomain"></strong><p id="claimSuccessExpiry"></p><div class="subpage-success-actions"><button type="button" id="claimSuccessCopy">复制域名</button><button type="button" id="claimSuccessDns">去解析</button><button type="button" id="claimSuccessRecords">查看记录</button></div><button type="button" class="subpage-success-close" id="closeClaimSuccess">完成</button></div></dialog>`;
        const $r=(q)=>root.querySelector(q),poolGrid=$r("#claimPoolGrid"),prefixInput=$r("#claimPrefixInput"),preview=$r("#claimDomainPreview"),validation=$r("#claimValidationState"),claimButton=$r("#submitSubdomainClaim"),reason=$r("#claimDisabledReason"),recordList=$r("#claimRecordList"),successDialog=$r("#claimSuccessDialog");
        let selectedPool=poolCatalog[0];
        const statusLabel={active:"正常",pending_dns:"处理中",queued:"处理中",frozen:"冻结",reclaimed:"已回收",failed:"待处理"};
        const isPrefixValid=v=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(v);
        const setValidation=(state,message)=>{validation.dataset.state=state;validation.querySelector("span").textContent=message;};
        const renderPools=()=>{poolGrid.querySelectorAll("[data-pool]").forEach(card=>{const suffix=card.dataset.pool,enabled=poolsFresh&&activePools.includes(suffix),cached=!poolsFresh&&activePools.includes(suffix);card.classList.toggle("selected",suffix===selectedPool);card.setAttribute("aria-pressed",String(suffix===selectedPool));const label=card.querySelector("[data-pool-state]");label.textContent=poolsFresh?(enabled?"已开放":"暂未开放"):cached?"缓存 · 待确认":"状态同步中";card.disabled=poolsFresh&&!enabled;});};
        const updatePreview=()=>{const v=prefixInput.value.trim().toLowerCase();preview.textContent=v&&selectedPool?v+selectedPool:"选择基础池并输入前缀";$r("#copyClaimPreview").disabled=!(v&&selectedPool);};
        const updateClaimButton=()=>{const v=prefixInput.value.trim().toLowerCase(),isPermanent=$r("#claimDurationMode").value==="permanent";let why="";if(!safeW||!safeW.initData)why="请从QT DNS 小程序登录后领取。";else if(!accountReady)why="正在读取账户权益，请稍候。";else if(!membership||!membership.verified)why="请先加入指定群并完成签到，群成员状态通过后即可领取。";else if(isPermanent&&permanentCredits<1)why="永久领取次数不足，请联系管理员获取永久次数。";else if(!isPermanent&&credits<1)why="当前普通领取资格为 0；完成指定群首次签到或使用积分兑换可获得资格。";else if(!poolsFresh)why="基础池状态尚未确认，请刷新后重试。";else if(!activePools.includes(selectedPool))why="当前基础池暂未开放，请选择其他基础池。";else if(!v)why="请输入你想要的域名前缀。";else if(v.length>63||!isPrefixValid(v))why="前缀格式不正确：仅支持 1–63 位字母、数字或连字符，且不能以连字符开头或结尾。";else if(checking)why="正在实时校验前缀，请稍候。";else if(!checkResult||checkResult.prefix!==v||checkResult.suffix!==selectedPool)why="等待实时校验结果。";else if(!checkResult.available)why=checkResult.reason||"该前缀当前不可领取。";else if(claimSubmitting)why="正在提交领取申请，请勿重复操作。";claimButton.disabled=Boolean(why);reason.textContent=why||"资格与前缀均已确认，可以提交领取。";};
        const refreshPools=async()=>{if(poolsLoading)return;poolsLoading=true;$r("#refreshClaimPools").disabled=true;$r("#refreshClaimPools").textContent="刷新中…";try{const data=await apiRequest("/api/v1/subdomains/options");if(!Array.isArray(data.suffixes))throw new Error("基础池列表格式异常");activePools=data.suffixes.map(x=>"."+String(x).replace(/^\./,"" )).filter(x=>poolCatalog.includes(x));poolsFresh=true;try{localStorage.setItem("qtdns-subdomain-pools-v1",JSON.stringify(activePools));}catch{}if(!activePools.includes(selectedPool)&&activePools.length)selectedPool=activePools[0];renderPools();setValidation("idle",activePools.length?"基础池状态已更新；输入前缀即可开始校验。":"当前暂无开放的基础池，请稍后刷新。");}catch(error){poolsFresh=false;renderPools();setValidation("error","基础池加载失败，请点击“刷新列表”重试。" );}finally{poolsLoading=false;$r("#refreshClaimPools").disabled=false;$r("#refreshClaimPools").textContent="刷新列表";updatePreview();updateClaimButton();}};
        const refreshAccount=async()=>{if(!safeW||!safeW.initData){accountReady=true;membership={verified:false};credits=0;permanentCredits=0;points=0;$r("#claimCreditValue").textContent="登录后查看";$r("#permanentClaimCreditValue").textContent="登录后查看";$r("#claimPointsValue").textContent="登录后查看";$r("#claimMembershipValue").textContent="未登录";$r("#claimGateText").textContent="请从QT DNS 小程序登录后查看领取资格。";updateClaimButton();return;}try{const [account,gate]=await Promise.all([apiRequest("/api/v1/account/overview"),apiRequest("/api/safew/auth",{method:"POST",body:{initData:safeW.initData}})]);credits=Number(account.claimCredits||0);permanentCredits=Number(account.permanentClaimCredits||0);points=Number(account.points||0);membership=gate.membership||account.membership||{verified:false};accountReady=true;$r("#claimCreditValue").textContent=credits+" 次";$r("#permanentClaimCreditValue").textContent=permanentCredits+" 次";$r("#claimPointsValue").textContent=points;$r("#claimMembershipValue").textContent=membership.verified?"已通过":"待完成";$r("#claimGateText").textContent=membership.verified?(credits>0?"领取资格已就绪，可以选择基础池并创建域名。":"当前暂无领取资格；请在指定群完成首次签到，或使用积分兑换领取天数。") : "尚未完成指定群成员核验；请加入指定群并签到，完成后点击刷新状态。";const gateActions=$r("#claimGateActions");gateActions.replaceChildren();const group=(membership.groups||[]).find(x=>x.key==="qingtian"&&x.url)|| (membership.groups||[]).find(x=>!x.joined&&x.url);if((!membership.verified||credits<1)&&group){const link=serviceNode("button",{type:"button",class:"text-button"},"进入官方交流群签到");link.addEventListener("click",openOfficialGroup);gateActions.append(link);}const refresh=serviceNode("button",{type:"button"},"刷新状态");refresh.addEventListener("click",refreshAccount);gateActions.append(refresh);}catch(error){accountReady=false;$r("#claimGateText").textContent="账户权益暂时无法读取，请点击下方重试。";$r("#claimMembershipValue").textContent="暂不可用";}updateClaimButton();};
        const refreshClaims=async()=>{if(claimsLoading)return;claimsLoading=true;$r("#refreshClaimRecords").disabled=true;$r("#refreshClaimRecords").textContent="刷新中…";recordList.innerHTML='<div class="subpage-record-skeleton"></div><div class="subpage-record-skeleton"></div>';$r("#claimRecordsState").textContent="正在读取领取记录…";try{const data=await apiRequest("/api/v1/subdomains/claims");claims=Array.isArray(data.claims)?data.claims:[];renderClaims();$r("#claimRecordsState").textContent=claims.length?"共 "+claims.length+" 条领取记录":"暂时没有领取记录";}catch(error){recordList.innerHTML='<div class="subpage-empty"><b>领取记录暂时无法加载</b><p>请检查网络连接后重试，已有记录不会受影响。</p><button type="button" id="retryClaimRecords">重新加载</button></div>';$r("#claimRecordsState").textContent="加载失败";$r("#retryClaimRecords")?.addEventListener("click",refreshClaims);}finally{claimsLoading=false;$r("#refreshClaimRecords").disabled=false;$r("#refreshClaimRecords").textContent="刷新记录";}};
        const renderClaims=()=>{recordList.replaceChildren();const query=$r("#claimRecordSearch").value.trim().toLowerCase(),filter=$r("#claimRecordFilter").value;const rows=claims.filter(item=>{const state=item.status==="pending_dns"||item.status==="queued"?"active":item.status;return(!query||(String(item.domain||"")+" "+String(item.suffix||"")).toLowerCase().includes(query))&&(filter==="all"||state===filter);});if(!rows.length){const empty=document.createElement("div");empty.className="subpage-empty";empty.innerHTML=claims.length?"<b>没有匹配的记录</b><p>试试修改搜索内容或状态筛选。</p>":"<b>还没有领取记录</b><p>完成指定群首次签到即可获得 1 次免费领取资格。选择基础池、填写前缀并通过校验，就能创建你的第一个二级域名。</p>";if(!claims.length){const go=document.createElement("button");go.type="button";go.textContent="返回顶部开始领取";go.addEventListener("click",()=>prefixInput.scrollIntoView({behavior:"smooth",block:"center"}));empty.append(go);}recordList.append(empty);return;}for(const item of rows){const card=document.createElement("article");card.className="subpage-record-card";const head=document.createElement("div");head.className="subpage-record-head";const name=document.createElement("strong");name.textContent=item.domain||"域名记录";const badge=document.createElement("span");badge.className="subpage-status-badge status-"+String(item.status||"unknown");badge.textContent=statusLabel[item.status]||"状态更新中";head.append(name,badge);const meta=document.createElement("div");meta.className="subpage-record-meta";const expires=Number(item.expiresAt||0),days=item.isPermanent?null:(expires?Math.max(0,Math.ceil((expires-Date.now())/86400000)):null);const suffix=poolCatalog.find(x=>String(item.domain||"").endsWith(x))||"—";meta.innerHTML=`<span>有效期：${item.isPermanent?"永久":days===null?"暂不可用":days+" 天剩余"}</span><span>到期：${item.isPermanent?"永久":expires?new Date(expires).toLocaleDateString():"待更新"}</span><span>领取：${item.createdAt?new Date(item.createdAt).toLocaleString():"—"}</span><span>基础池：${suffix}</span>`;const actions=document.createElement("div");actions.className="subpage-record-actions";const copy=serviceNode("button",{type:"button"},"复制");copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(item.domain);toast("域名已复制");}catch{toast("复制失败，请长按域名复制");}});const dns=serviceNode("button",{type:"button"},"去解析");dns.disabled=item.status==="frozen"||item.status==="reclaimed";dns.addEventListener("click",()=>{if(dns.disabled)return;$("#recordDomain").value=item.domain;updateRecordDomainHint();$("#recordStatus").textContent="已选择二级域名；请按页面提示管理解析记录。";showTab("records");});const detail=document.createElement("details");const summary=document.createElement("summary");summary.textContent="查看详情";const body=document.createElement("p");body.textContent="域名："+item.domain+"；状态："+(statusLabel[item.status]||item.status||"未知")+"；领取时间："+String(item.createdAt||"暂不可用")+"；有效期："+(item.isPermanent?"永久":(item.durationDays||30)+" 天")+"。";detail.append(summary,body);actions.append(copy,dns,detail);card.append(head,meta,actions);recordList.append(card);}};
        const runCheck=async()=>{const value=prefixInput.value.trim().toLowerCase(),seq=++checkSeq;checkResult=null;checking=false;updatePreview();if(!value){setValidation("idle","输入前缀后将自动检查格式、保留词与占用状态。");updateClaimButton();return;}if(value.length>63||!isPrefixValid(value)){setValidation("error","前缀格式不正确：仅支持 1–63 位字母、数字或连字符，且首尾不能为连字符。");updateClaimButton();return;}if(!poolsFresh||!activePools.includes(selectedPool)){setValidation("error","当前基础池状态尚未确认或暂未开放，请刷新列表后重试。");updateClaimButton();return;}checking=true;setValidation("loading","正在检查格式、保留词与占用状态…");updateClaimButton();try{const data=await apiRequest("/api/v1/subdomains/check?prefix="+encodeURIComponent(value)+"&suffix="+encodeURIComponent(selectedPool));if(seq!==checkSeq)return;checkResult={prefix:value,suffix:selectedPool,available:Boolean(data.available),reason:String(data.reason||"")};setValidation(data.available?"success":"error",data.reason|| (data.available?"该前缀可以领取。":"该前缀暂不可领取。"));}catch(error){if(seq!==checkSeq)return;checkResult={prefix:value,suffix:selectedPool,available:false,reason:error.message||"暂时无法校验，请稍后重试。"};setValidation("error","暂时无法校验，请点击输入框后重试。" );}finally{if(seq===checkSeq){checking=false;updateClaimButton();}}};
        const scheduleCheck=()=>{clearTimeout(checkTimer);checkResult=null;updatePreview();if(!prefixInput.value.trim()){setValidation("idle","输入前缀后将自动检查格式、保留词与占用状态。");updateClaimButton();return;}checkTimer=setTimeout(runCheck,280);updateClaimButton();};
        poolGrid.querySelectorAll("[data-pool]").forEach(card=>card.addEventListener("click",()=>{if(card.disabled)return;selectedPool=card.dataset.pool;checkResult=null;renderPools();scheduleCheck();}));
        prefixInput.addEventListener("input",scheduleCheck);$r("#clearClaimPrefix").addEventListener("click",()=>{prefixInput.value="";scheduleCheck();prefixInput.focus();});
        $r("#copyClaimPreview").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(preview.textContent);toast("完整域名已复制");}catch{toast("复制失败，请手动复制");}});
        $r("#claimDurationMode").addEventListener("change",updateClaimButton);$r("#refreshClaimStatus").addEventListener("click",refreshAccount);$r("#refreshClaimPools").addEventListener("click",refreshPools);$r("#refreshClaimRecords").addEventListener("click",refreshClaims);$r("#claimRecordSearch").addEventListener("input",renderClaims);$r("#claimRecordFilter").addEventListener("change",renderClaims);
        $r("[data-subpage-back]").addEventListener("click",()=>goBack());
        $r("#submitSubdomainClaim").addEventListener("click",async()=>{if(claimSubmitting||claimButton.disabled)return;claimSubmitting=true;updateClaimButton();claimButton.textContent="正在提交…";try{const token=await apiRequest("/api/v1/subdomains/token");const domain=prefixInput.value.trim().toLowerCase()+selectedPool;const result=await apiRequest("/api/v1/subdomains/claims",{method:"POST",headers:{"Idempotency-Key":window.crypto.randomUUID()},body:{domain,claimToken:token.claimToken,duration:$r("#claimDurationMode").value}});const claim=result.claim||result;if(!claim.domain)throw new Error("领取结果暂未返回，请刷新记录确认状态。");$r("#claimSuccessDomain").textContent=claim.domain;$r("#claimSuccessExpiry").textContent=claim.isPermanent?"使用期限：永久 · 已扣减 1 次永久次数 · "+(result.dnsPending?"解析配置待处理":"领取记录已建立"):"有效期："+(claim.durationDays||30)+" 天 · "+(result.dnsPending?"解析配置待处理":"领取记录已建立");successDialog.showModal();prefixInput.value="";scheduleCheck();await Promise.all([refreshClaims(),refreshAccount()]);toast(result.dnsPending?"领取申请已受理":"领取成功");}catch(error){setValidation("error",error.message||"领取未完成，请稍后重试。");toast("领取未完成，请检查提示");}finally{claimSubmitting=false;claimButton.textContent="立即领取";updateClaimButton();}});
        const copySuccess=async()=>{try{await navigator.clipboard.writeText($r("#claimSuccessDomain").textContent);toast("域名已复制");}catch{toast("复制失败，请长按域名复制");}};
        $r("#claimSuccessCopy").addEventListener("click",copySuccess);$r("#closeClaimSuccess").addEventListener("click",()=>successDialog.close());successDialog.addEventListener("click",e=>{if(e.target===successDialog)successDialog.close();});
        $r("#claimSuccessDns").addEventListener("click",()=>{const domain=$r("#claimSuccessDomain").textContent;successDialog.close();$("#recordDomain").value=domain;updateRecordDomainHint();showTab("records");});
        $r("#claimSuccessRecords").addEventListener("click",()=>{successDialog.close();$r("#claimRecordList").scrollIntoView({behavior:"smooth",block:"start"});});
        renderPools();updatePreview();updateClaimButton();
        refreshPools();refreshAccount();refreshClaims();
      }else if(key==="purchase"){
        const suffixes=[".com",".net",".org",".cn",".com.cn",".net.cn",".org.cn",".gov.cn",".edu.cn",".top",".xyz",".vip",".club",".shop",".site",".online",".tech",".store",".app",".dev",".io",".ai",".co",".me",".cc",".tv",".info",".biz",".pro",".ltd",".link",".work",".art",".fun",".live",".cloud",".host",".space",".website",".today",".life",".world",".email",".news",".blog",".icu",".ink",".win",".design",".studio",".digital",".group",".center",".solutions",".services",".company",".team",".plus",".one",".run",".fit",".sale",".market",".hk",".tw",".us",".uk",".co.uk",".jp",".kr",".sg",".de",".fr",".ru",".au",".ca",".in",".中国",".公司",".网络",".中文网",".商城",".在线",".网址",".我爱你",".集团",".世界",".网站",".信息",".移动",".商店",".娱乐",".游戏",".网店",".商标",".招聘",".点评",".餐厅",".公益",".政务",".机构",".香港",".台湾",".澳门"];
        const suffixGroups={popular:[".com",".net",".org",".cn",".com.cn",".top",".xyz",".vip",".shop",".site",".online",".tech",".io",".ai",".app",".dev"],region:[".cn",".com.cn",".net.cn",".org.cn",".hk",".tw",".us",".uk",".co.uk",".jp",".kr",".sg",".de",".fr",".ru",".au",".ca",".in",".香港",".台湾",".澳门"],idn:[".中国",".公司",".网络",".中文网",".商城",".在线",".网址",".我爱你",".集团",".世界",".网站",".信息",".移动",".商店",".娱乐",".游戏",".网店",".商标",".招聘",".点评",".餐厅",".公益",".政务",".机构"],new:[".top",".xyz",".vip",".club",".shop",".site",".online",".tech",".store",".app",".dev",".art",".fun",".live",".cloud",".space",".website",".today",".life",".world",".design",".studio",".digital",".group"],all:suffixes};
        const page=document.createElement("div");page.className="purchase-page";
        page.innerHTML='<section class="purchase-hero"><button type="button" class="purchase-back" data-purchase-back>‹ 返回首页</button><div class="purchase-hero-main"><span class="purchase-kicker">QT DNS · DOMAIN REGISTRATION</span><h2>域名购买</h2><p>搜索心仪域名，选择注册后缀与年限，查看实时可用状态和服务报价。</p><div class="purchase-capabilities"><span>实时校验</span><span>中文域名支持</span><span>多后缀可选</span><span>失败自动回滚</span></div></div><div class="purchase-hero-orb" aria-hidden="true">DNS</div></section>'+
        '<section class="purchase-panel purchase-search-panel"><div class="purchase-section-title"><div><span class="purchase-eyebrow">FIND YOUR DOMAIN</span><h3>搜索心仪域名</h3><p>支持英文、中文域名，也可只输入名称。</p></div><span class="purchase-title-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg></span></div>'+
        '<form id="purchaseSearchForm" novalidate><label class="purchase-label" for="purchaseDomainInput">输入域名或名称</label><div class="purchase-domain-input"><input id="purchaseDomainInput" name="domain" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="例如 example 或 晴天.中国"><button type="button" id="purchaseClearInput" aria-label="清空域名"><span data-purchase-icon="close"></span></button></div>'+
        '<div class="purchase-suffix-row"><div><span class="purchase-label">当前后缀</span><button type="button" id="openSuffixPicker" class="purchase-suffix-current"><span id="purchaseSuffixValue">.com</span><span data-purchase-icon="chevron"></span></button></div><div class="purchase-years-field"><label class="purchase-label" for="purchaseYears"><span data-purchase-icon="years"></span> 注册年限</label><select id="purchaseYears" name="years"><option value="1">1 年</option><option value="2">2 年</option><option value="3">3 年</option><option value="5">5 年</option><option value="10">10 年</option></select></div></div>'+
        '<div class="purchase-domain-preview"><small>完整域名预览</small><strong id="purchaseDomainPreview">yourname.com</strong><span id="purchasePreviewHint">输入名称后自动生成</span></div><button type="submit" id="purchaseQueryButton" class="purchase-primary" disabled>查询可用状态与报价</button><p id="purchaseQueryReason" class="purchase-button-reason">请输入域名或名称后开始查询。</p><div id="purchaseQueryToast" class="purchase-inline-toast" role="status" aria-live="polite"></div></form></section>'+
        '<section class="purchase-panel purchase-result-panel" id="purchaseResultPanel" hidden><div class="purchase-section-title"><div><span class="purchase-eyebrow">SEARCH RESULT</span><h3>查询结果与报价</h3></div><span id="purchaseResultBadge" class="purchase-status-badge">待查询</span></div><div class="purchase-result-domain"><small>查询域名</small><strong id="purchaseResultDomain"></strong><span id="purchaseResultYears"></span></div><div class="purchase-result-grid"><div><small>可用状态</small><b id="purchaseAvailability">—</b></div><div><small>注册报价</small><b id="purchasePrice">—</b></div></div><p id="purchaseResultMessage" class="purchase-result-message" role="status" aria-live="polite"></p><div class="purchase-result-actions"><button type="button" id="purchaseAddDraft" disabled>加入待购清单</button><button type="button" id="purchaseRetry">重新查询</button><button type="button" id="purchaseCopyDomain">复制域名</button><button type="button" id="purchaseSwitchSuffix">切换后缀</button></div></section>'+
        '<section class="purchase-panel"><div class="purchase-section-title"><div><span class="purchase-eyebrow">SAVED DOMAINS</span><h3>待购清单 <em id="purchaseDraftCount">0</em></h3><p>草稿仅保存域名与年限，不会产生扣款。</p></div><span class="purchase-title-icon" data-purchase-icon="draft"></span></div><div class="purchase-toolbar"><label class="purchase-search-small"><span data-purchase-icon="search"></span><input id="purchaseDraftSearch" type="search" placeholder="搜索域名"></label><select id="purchaseDraftFilter" aria-label="筛选待购清单"><option value="all">全部状态</option><option value="quoted">已获取报价</option><option value="pending_check">待查询</option><option value="pending_review">待处理</option></select><button type="button" id="refreshPurchaseDrafts">刷新</button></div><div id="purchaseDraftState" class="purchase-state-line" role="status" aria-live="polite">正在读取待购清单…</div><div id="purchaseDraftList" class="purchase-draft-list"><div class="purchase-skeleton"></div><div class="purchase-skeleton"></div></div><button type="button" id="clearPurchaseDrafts" class="purchase-text-button" disabled>清空待购清单</button></section>'+
        '<section class="purchase-panel"><div class="purchase-section-title"><div><span class="purchase-eyebrow">RECENT SEARCHES</span><h3>最近查询</h3></div><span class="purchase-title-icon" data-purchase-icon="history"></span></div><div id="purchaseRecentList" class="purchase-chip-list"><span class="purchase-muted">还没有查询记录</span></div><div class="purchase-hot-title">热门后缀</div><div id="purchaseHotSuffixes" class="purchase-chip-list"></div></section>'+
        '<section class="purchase-panel purchase-help-panel"><details><summary><span data-purchase-icon="suffix"></span><span>查询与报价说明</span><span class="purchase-summary-chevron">⌄</span></summary><p>域名可用性和价格以实时查询结果及最终确认信息为准。不同后缀、注册年限及特殊域名的报价可能不同。</p></details><details><summary><span data-purchase-icon="suffix"></span><span>中文域名说明</span><span class="purchase-summary-chevron">⌄</span></summary><p>页面优先以 Unicode 中文显示；提交查询时自动转换为 Punycode 编码，确保域名格式一致。</p></details><details><summary><span data-purchase-icon="years"></span><span>办理流程</span><span class="purchase-summary-chevron">⌄</span></summary><p>搜索域名 → 选择后缀与年限 → 查询状态与报价 → 加入待购清单 → 提交购买意向 → 查看处理状态。</p></details><details><summary><span data-purchase-icon="safe"></span><span>交易与安全提示</span><span class="purchase-summary-chevron">⌄</span></summary><p>提交前请核对域名拼写、后缀和年限。当前页面仅提交购买意向，不会扣款或执行注册；服务异常时请稍后重试。</p></details><div class="purchase-support"><span data-purchase-icon="support"></span><div><small>官方客服</small><b>平台客服入口</b></div></div></section><p class="purchase-safety-note">QT DNS / 晴天域礼 · 域名状态与报价以实际查询结果为准。</p>'+
        '<dialog id="purchaseSuffixDialog" class="purchase-suffix-dialog"><div class="purchase-picker-head"><div><span class="purchase-eyebrow">DOMAIN EXTENSIONS</span><h3>选择域名后缀</h3></div><button type="button" id="closeSuffixPicker" aria-label="关闭"><span data-purchase-icon="close"></span></button></div><label class="purchase-suffix-search"><span data-purchase-icon="search"></span><input id="purchaseSuffixSearch" type="search" placeholder="搜索后缀，例如 .com 或 .中国"></label><div class="purchase-suffix-categories" id="purchaseSuffixCategories"><button type="button" data-suffix-category="popular" class="active">热门</button><button type="button" data-suffix-category="region">国别地区</button><button type="button" data-suffix-category="idn">中文后缀</button><button type="button" data-suffix-category="new">新顶级</button><button type="button" data-suffix-category="all">全部</button></div><div id="purchaseSuffixList" class="purchase-suffix-list"></div><p class="purchase-picker-note">选择后缀后会自动更新完整域名预览。</p></dialog>';
        root.append(page);
        const iconSvg={search:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>',suffix:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>',years:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h3m-3 3h7"/></svg>',draft:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5M8 13h8M8 17h6"/></svg>',history:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5m4-1v5l3 2"/></svg>',safe:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 6v5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg>',support:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="12" width="4" height="7" rx="2"/><rect x="17" y="12" width="4" height="7" rx="2"/><path d="M17 20h-5"/></svg>',close:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',chevron:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'};page.querySelectorAll("[data-purchase-icon]").forEach(n=>{n.innerHTML=iconSvg[n.dataset.purchaseIcon]||"";n.setAttribute("aria-hidden","true");});const $p=q=>page.querySelector(q),form=$p("#purchaseSearchForm"),input=$p("#purchaseDomainInput"),years=$p("#purchaseYears"),queryButton=$p("#purchaseQueryButton"),reason=$p("#purchaseQueryReason"),preview=$p("#purchaseDomainPreview"),suffixValue=$p("#purchaseSuffixValue"),picker=$p("#purchaseSuffixDialog"),suffixSearch=$p("#purchaseSuffixSearch"),suffixList=$p("#purchaseSuffixList"),draftList=$p("#purchaseDraftList");
        let selectedSuffix=".com",activeCategory="popular",drafts=[],currentResult=null,querying=false,draftsLoading=false,submittingIntent=false;
        const toAsciiSuffix=suffix=>{try{return "."+new URL("http://x"+suffix).hostname.split(".").slice(1).join(".").toLowerCase();}catch{return suffix.toLowerCase();}};
        const findSuffix=domain=>suffixes.filter(x=>domain.endsWith(toAsciiSuffix(x))).sort((a,b)=>toAsciiSuffix(b).length-toAsciiSuffix(a).length)[0]||"";
        const parseInput=()=>{const raw=input.value.trim();if(!raw)return null;const normalized=normalizeDomain(raw.includes(".")?raw:raw+selectedSuffix);if(!normalized)return null;const matched=findSuffix(normalized);if(raw.includes(".")&&matched){selectedSuffix=matched;suffixValue.textContent=matched;}return {domain:normalized,display:raw.includes(".")?raw:raw+selectedSuffix};};
        const updatePreview=()=>{const raw=input.value.trim(),parsed=parseInput();preview.textContent=parsed?parsed.display:(raw?raw+selectedSuffix:"yourname"+selectedSuffix);$p("#purchasePreviewHint").textContent=raw?(parsed?"已识别域名格式":"请检查域名格式"):"输入名称后自动生成";suffixValue.textContent=selectedSuffix;queryButton.disabled=!raw||!parsed||querying;reason.textContent=!raw?"请输入域名或名称后开始查询。":!parsed?"域名格式不正确，请检查名称与后缀。":querying?"正在查询，请稍候。":"确认域名与年限后即可查询。";return parsed;};
        const renderSuffixes=()=>{const q=suffixSearch.value.trim().toLowerCase(),list=(suffixGroups[activeCategory]||suffixes).filter(x=>x.toLowerCase().includes(q));suffixList.replaceChildren();if(!list.length){suffixList.append(serviceNode("div",{class:"purchase-empty"},"没有找到匹配的后缀，请更换关键词。"));return;}for(const suffix of list){const b=serviceNode("button",{type:"button",class:"purchase-suffix-option"+(suffix===selectedSuffix?" selected":"")},suffix);b.setAttribute("aria-pressed",String(suffix===selectedSuffix));b.addEventListener("click",()=>{const raw=input.value.trim();if(raw.includes(".")){const normalized=normalizeDomain(raw),oldSuffix=normalized&&findSuffix(normalized);if(normalized&&oldSuffix)input.value=normalized.slice(0,normalized.length-toAsciiSuffix(oldSuffix).length);}selectedSuffix=suffix;suffixValue.textContent=suffix;updatePreview();picker.close();});suffixList.append(b);}};
        const showPicker=()=>{suffixSearch.value="";activeCategory="popular";$p("#purchaseSuffixCategories").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.suffixCategory===activeCategory));renderSuffixes();picker.showModal();};
        const renderRecent=()=>{const list=$p("#purchaseRecentList");list.replaceChildren();if(!recentSearches.length){list.append(serviceNode("span",{class:"purchase-muted"},"还没有查询记录"));return;}for(const d of recentSearches.slice(0,8)){const b=serviceNode("button",{type:"button",class:"purchase-chip"},d);b.addEventListener("click",()=>{input.value=d;updatePreview();form.requestSubmit();});list.append(b);}const clear=serviceNode("button",{type:"button",class:"purchase-clear-recent"},"清空");clear.addEventListener("click",()=>{recentSearches.splice(0);try{localStorage.removeItem("qtdns-purchase-recent-v1");}catch{}renderRecent();});list.append(clear);};
        const addRecent=domain=>{const next=[domain,...recentSearches.filter(x=>x!==domain)].slice(0,8);recentSearches.splice(0,recentSearches.length,...next);try{localStorage.setItem("qtdns-purchase-recent-v1",JSON.stringify(next));}catch{}renderRecent();};
        const renderDrafts=()=>{draftList.replaceChildren();const q=$p("#purchaseDraftSearch").value.trim().toLowerCase(),filter=$p("#purchaseDraftFilter").value,rows=drafts.filter(x=>(!q||x.domain.toLowerCase().includes(q))&&(filter==="all"||x.status===filter));$p("#purchaseDraftCount").textContent=String(drafts.length);$p("#clearPurchaseDrafts").disabled=!drafts.length;if(!rows.length){const empty=serviceNode("div",{class:"purchase-empty"});empty.append(serviceNode("b",{},drafts.length?"没有符合条件的草稿":"把心仪域名先加入清单"),serviceNode("p",{},drafts.length?"试试修改搜索词或状态筛选。":"查询到可用域名后，可以保存域名与年限，稍后继续办理。"));draftList.append(empty);return;}for(const item of rows){const card=serviceNode("article",{class:"purchase-draft-card"}),head=serviceNode("div",{class:"purchase-draft-head"});head.append(serviceNode("strong",{},item.displayDomain||item.domain),serviceNode("span",{class:"purchase-status-badge"},({quoted:"已获取报价",pending_check:"待查询",pending_review:"待处理"}[item.status]||"待处理")));const meta=serviceNode("p",{},item.years+" 年 · "+(item.price!==undefined&&item.price!==null?String(item.currency||"")+" "+String(item.price):"报价待确认")+" · "+(item.createdAt?new Date(item.createdAt).toLocaleString():"刚刚加入"));const actions=serviceNode("div",{class:"purchase-draft-actions"}),remove=serviceNode("button",{type:"button"},"移除"),intent=serviceNode("button",{type:"button"},"提交购买意向");remove.addEventListener("click",()=>removeDraft(item.id));intent.disabled=!item.quoteId||item.status==="pending_review"||submittingIntent;intent.addEventListener("click",()=>submitIntent(item));actions.append(remove,intent);card.append(head,meta,actions);draftList.append(card);}};
        const refreshDrafts=async()=>{if(draftsLoading)return;draftsLoading=true;$p("#refreshPurchaseDrafts").disabled=true;$p("#purchaseDraftState").textContent="正在同步待购清单…";draftList.innerHTML='<div class="purchase-skeleton"></div><div class="purchase-skeleton"></div>';try{const data=await apiRequest("/api/v1/domain-purchase/drafts");drafts=Array.isArray(data.drafts)?data.drafts:[];$p("#purchaseDraftState").textContent=drafts.length?"已同步 "+drafts.length+" 条草稿":"清单已同步";renderDrafts();}catch(error){draftList.replaceChildren(serviceNode("div",{class:"purchase-empty"},"待购清单暂时无法加载，请点击刷新重试。"));$p("#purchaseDraftState").textContent="同步失败";}finally{draftsLoading=false;$p("#refreshPurchaseDrafts").disabled=false;}};
        const removeDraft=async id=>{try{await apiRequest("/api/v1/domain-purchase/drafts/"+encodeURIComponent(id),{method:"DELETE"});drafts=drafts.filter(x=>x.id!==id);renderDrafts();toast("已从待购清单移除");}catch(error){toast(error.message||"移除失败，请稍后重试");}};
        const submitIntent=async item=>{if(submittingIntent||!item.quoteId)return;submittingIntent=true;try{const data=await apiRequest("/api/v1/domain-purchase/intents",{method:"POST",headers:{"Idempotency-Key":crypto.randomUUID()},body:{draftId:item.id,quoteId:item.quoteId,domain:item.domain,years:item.years}});item.status="pending_review";item.intentId=data.intent?.id;toast("购买意向已提交，当前状态：待处理");renderDrafts();}catch(error){toast(error.message||"提交未完成，请稍后重试");}finally{submittingIntent=false;renderDrafts();}};
        const queryDomain=async()=>{const parsed=updatePreview();if(!parsed||querying)return;querying=true;queryButton.disabled=true;queryButton.textContent="查询中…";$p("#purchaseQueryToast").textContent="正在查询域名可用状态与报价…";const panel=$p("#purchaseResultPanel");panel.hidden=false;$p("#purchaseResultBadge").textContent="查询中";$p("#purchaseResultDomain").textContent=parsed.display;$p("#purchaseResultYears").textContent=years.value+" 年注册";$p("#purchaseAvailability").textContent="查询中";$p("#purchasePrice").textContent="—";$p("#purchaseResultMessage").textContent="正在读取实时查询结果，请稍候。";$p("#purchaseAddDraft").disabled=true;currentResult=null;
          try{const av=await apiRequest("/api/v1/domains/availability",{method:"POST",body:{domain:parsed.domain,years:Number(years.value)}});const result=String(av.result||(av.available?"available":"unavailable")).toLowerCase(),available=av.available===true&&result==="available";let quote=null;if(available)quote=await apiRequest("/api/v1/orders/quote",{method:"POST",body:{domain:parsed.domain,years:Number(years.value)}});const status=available?"可注册":result==="reserved"?"保留":["registered","unavailable"].includes(result)?"已注册或不可注册":"暂不可查询";$p("#purchaseResultDomain").textContent=parsed.display;currentResult={domain:parsed.domain,displayDomain:parsed.display,years:Number(years.value),available,status,quote};$p("#purchaseResultBadge").textContent=available?"可注册":status;$p("#purchaseAvailability").textContent=status;$p("#purchasePrice").textContent=quote?String(quote.currency||"")+" "+String(quote.price):"—";$p("#purchaseResultMessage").textContent=available?"域名当前可注册，报价有效期以服务端返回为准。":status==="已注册或不可注册"?"该域名当前不可注册，请尝试其他名称或后缀。":"当前无法确认域名状态，请稍后重新查询。";$p("#purchaseAddDraft").disabled=!available||!quote;addRecent(parsed.display);
          }catch(error){$p("#purchaseResultDomain").textContent=parsed.display;currentResult={domain:parsed.domain,displayDomain:parsed.display,years:Number(years.value),available:false,status:"暂不可查询",quote:null};$p("#purchaseResultBadge").textContent="服务暂不可用";$p("#purchaseAvailability").textContent="暂不可查询";$p("#purchasePrice").textContent="—";$p("#purchaseResultMessage").textContent="查询服务暂不可用，请稍后重试。";$p("#purchaseQueryToast").textContent="查询未完成，可点击重新查询。";$p("#purchaseAddDraft").disabled=true;}
          finally{querying=false;queryButton.disabled=!input.value.trim()||!normalizeDomain(input.value.includes(".")?input.value:input.value+selectedSuffix);queryButton.textContent="查询可用状态与报价";reason.textContent=queryButton.disabled?"请输入有效域名。":"可以重新查询或加入待购清单。";}
        };
        $p("#purchaseAddDraft").addEventListener("click",async()=>{if(!currentResult?.available||!currentResult.quote)return;const button=$p("#purchaseAddDraft");button.disabled=true;button.textContent="保存中…";try{const data=await apiRequest("/api/v1/domain-purchase/drafts",{method:"POST",headers:{"Idempotency-Key":crypto.randomUUID()},body:{domain:currentResult.domain,displayDomain:currentResult.displayDomain,years:currentResult.years,quoteId:currentResult.quote.quoteId}});if(!drafts.some(x=>x.id===data.draft.id))drafts.unshift(data.draft);renderDrafts();toast("已加入待购清单");}catch(error){toast(error.message||"保存失败，请稍后重试");}finally{button.textContent="加入待购清单";button.disabled=!currentResult?.available;}});
        $p("#purchaseRetry").addEventListener("click",queryDomain);$p("#purchaseCopyDomain").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(currentResult?.domain||"");toast("域名已复制");}catch{toast("复制失败，请手动复制");}});$p("#purchaseSwitchSuffix").addEventListener("click",showPicker);
        $p("#purchaseClearInput").addEventListener("click",()=>{input.value="";updatePreview();input.focus();});input.addEventListener("input",updatePreview);years.addEventListener("change",()=>{if(currentResult){currentResult=null;$p("#purchaseResultPanel").hidden=true;}updatePreview();});
        $p("#openSuffixPicker").addEventListener("click",showPicker);$p("#closeSuffixPicker").addEventListener("click",()=>picker.close());picker.addEventListener("click",e=>{if(e.target===picker)picker.close();});suffixSearch.addEventListener("input",renderSuffixes);$p("#purchaseSuffixCategories").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{activeCategory=b.dataset.suffixCategory;$p("#purchaseSuffixCategories").querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));renderSuffixes();}));
        $p("[data-purchase-back]").addEventListener("click",()=>goBack());form.addEventListener("submit",e=>{e.preventDefault();queryDomain();});$p("#purchaseDraftSearch").addEventListener("input",renderDrafts);$p("#purchaseDraftFilter").addEventListener("change",renderDrafts);$p("#refreshPurchaseDrafts").addEventListener("click",refreshDrafts);$p("#clearPurchaseDrafts").addEventListener("click",async()=>{for(const item of [...drafts])await removeDraft(item.id);});
        const hot=$p("#purchaseHotSuffixes");for(const suffix of suffixGroups.popular.slice(0,10)){const b=serviceNode("button",{type:"button",class:"purchase-chip"},suffix);b.addEventListener("click",()=>{selectedSuffix=suffix;suffixValue.textContent=suffix;updatePreview();input.focus();});hot.append(b);}
        try{const saved=JSON.parse(localStorage.getItem("qtdns-purchase-recent-v1")||"[]");if(Array.isArray(saved))recentSearches.splice(0,recentSearches.length,...saved.filter(x=>typeof x==="string").slice(0,8));}catch{}
        renderRecent();renderSuffixes();updatePreview();refreshDrafts();
      }else if(key==="gift"){
        const shell=serviceNode("section",{class:"gift-workspace"});
        shell.innerHTML=`<div class="gift-hero"><div class="gift-hero-icon" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M5 14h22v14H5zM3.5 9.5h25v5h-25zM16 9.5v18"/><path d="M16 9.5c-7 0-8-6-4-6 3 0 4 6 4 6Zm0 0c7 0 8-6 4-6-3 0-4 6-4 6Z"/></svg></div><div><h2>域名赠送</h2><p>支持站内好友赠送过户；正式域名可在符合条件时获取转移码；免费二级域名仅限站内流转。</p></div></div><div class="gift-capabilities"><span>站内过户</span><span>符合条件可转出</span><span>申请记录可查</span><span>防误赠确认</span></div><div class="gift-tabs" role="tablist" aria-label="赠送与转出方式"><button type="button" class="active" data-gift-mode="internal" role="tab" aria-selected="true">站内赠送</button><button type="button" data-gift-mode="external" role="tab" aria-selected="false">正式域名转出</button><button type="button" data-gift-mode="link" role="tab" aria-selected="false">好友领取链接</button></div><div class="gift-domain-section"><div class="gift-section-heading"><div><b>我的域名</b><small>选择可办理的域名，冻结或锁定资产不可选择</small></div><button type="button" class="text-button" id="giftRefreshDomains">刷新</button></div><div class="gift-domain-tools"><input id="giftDomainSearch" type="search" placeholder="搜索完整域名" aria-label="搜索我的域名"><select id="giftDomainTypeFilter" aria-label="筛选域名类型"><option value="">全部类型</option><option value="formal">正式域名</option><option value="secondary">免费二级域名</option></select><select id="giftDomainStatusFilter" aria-label="筛选域名状态"><option value="">全部状态</option><option value="available">可办理</option><option value="blocked">不可办理</option></select></div><div class="gift-domain-grid" id="giftDomainGrid"><div class="skeleton-card">正在读取域名资产…</div><div class="skeleton-card">正在读取域名资产…</div></div><p class="gift-load-state" id="giftDomainState" role="status" aria-live="polite">正在同步你的域名资产。</p></div><div class="gift-mode-panel" id="giftModePanel"></div><div class="gift-records"><div class="gift-section-heading"><div><b>申请记录</b><small>赠送、领取链接与转出申请统一管理</small></div><button type="button" class="text-button" id="giftRefreshRecords">刷新记录</button></div><div class="gift-record-tools"><input id="giftRecordSearch" type="search" placeholder="搜索域名或接收方" aria-label="搜索申请记录"><select id="giftRecordFilter" aria-label="筛选申请状态"><option value="">全部状态</option><option value="pending_confirmation">待确认</option><option value="completed">已完成</option><option value="rejected">已拒绝</option><option value="cancelled">已撤销</option><option value="expired">已过期</option><option value="transfer_code_issued">转出中</option></select></div><div id="giftRecordList" class="gift-record-list"><div class="skeleton-card">正在读取申请记录…</div></div></div><details class="gift-rules"><summary>办理规则与安全说明</summary><div><h4>站内赠送</h4><p>仅可赠送本人名下状态正常、未冻结且未锁定的域名。接收方须为本站有效用户，不能赠送给自己。接收方确认后完成归属变更；接收后仍按群成员状态与平台规则执行，退群或违规可能触发冻结或回收。</p><h4>正式域名转出</h4><p>仅本人名下的正式域名，在满足域名规则及服务平台转出条件时可申请获取转移码。接收方需在其他服务平台发起转入。完成转出后，本站将不再提供该域名的解析、冻结或回收管理。</p><h4>免费二级域名</h4><p>二级域名归平台所有，不支持转出到其他服务平台；仅支持站内赠送或通过本站领取链接交由好友绑定领取。</p><h4>安全防刷</h4><p>禁止小号互赠、倒卖违规域名或绕开风控。异常申请可能被限制、撤销或回收。</p><p class="gift-support">官方客服：<b>平台客服入口</b></p></div></details><p class="gift-safety-note">请核对域名与接收方信息。转移码属于敏感凭据，请勿分享给无关人员。</p><dialog class="gift-confirm-dialog" id="giftConfirmDialog"><div class="gift-confirm-body"><div class="gift-dialog-heading"><b id="giftConfirmTitle">确认办理</b><button type="button" id="giftConfirmClose" aria-label="关闭">×</button></div><div id="giftConfirmSummary"></div><p>请确认信息无误后继续。提交后将按对应流程处理。</p><div class="gift-dialog-actions"><button type="button" class="secondary-button" id="giftConfirmCancel">再检查一下</button><button type="button" id="giftConfirmSubmit">确认提交</button></div></div></dialog>`;
        root.append(shell);
        const $g=(selector)=>shell.querySelector(selector),domainGrid=$g("#giftDomainGrid"),domainState=$g("#giftDomainState"),modePanel=$g("#giftModePanel"),recordList=$g("#giftRecordList");
        let domains=[],selectedDomain="",mode="internal",records=[],linkItems=[],currentRecipient=null,currentLink=null,currentAuthCode="",pendingAction=null,domainsFresh=false;
        const cached=(()=>{try{return JSON.parse(localStorage.getItem("qtdns-gift-domains-v1")||"[]");}catch{return [];}})();
        const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));const fmtDate=value=>value?new Date(value).toLocaleString():"—";const expiryLabel=value=>{if(!value)return"长期有效";const time=typeof value==="number"?value:Date.parse(value),days=Math.ceil((time-Date.now())/86400000);return (days>=0?"剩余 "+days+" 天":"已到期")+" · 到期 "+fmtDate(value);};
        const typeLabel=x=>x.type==="secondary"?"二级域名":"正式域名";
        const statusLabel=x=>({active:"正常",registered:"正常",pending_dns:"处理中",pending_review:"待确认",frozen:"已冻结",reclaimed:"已回收",locked:"已锁定",restricted:"状态受限",expired:"已到期",expired:"已到期",violating:"违规受限",suspended:"已暂停",disabled:"已停用"}[x.status]||"状态待确认");
        const selected=()=>domains.find(x=>x.domain===selectedDomain)||null;
        const renderDomains=()=>{domainGrid.replaceChildren();const q=$g("#giftDomainSearch").value.trim().toLocaleLowerCase(),typeFilter=$g("#giftDomainTypeFilter").value,statusFilter=$g("#giftDomainStatusFilter").value;const list=domains.filter(x=>(String(x.displayDomain||x.domain||"").toLocaleLowerCase().includes(q)||String(x.domain||"").toLocaleLowerCase().includes(q))&&(!typeFilter||x.type===typeFilter)&&(!statusFilter||(statusFilter==="available"?Boolean(x.giftable):!x.giftable)));if(!list.length){domainGrid.append(serviceNode("div",{class:"empty-card gift-domain-empty"},domains.length?"没有符合条件的域名，请调整搜索或筛选条件。":"当前账号暂无可展示的域名资产。"));return;}for(const item of list){const blocked=item.giftable===false||["frozen","reclaimed","locked","restricted","expired","violating"].includes(item.status)||item.locked;const card=serviceNode("button",{type:"button",class:"gift-domain-card"+(selectedDomain===item.domain?" active":"")+(blocked?" disabled":""),disabled:String(Boolean(blocked)),"aria-pressed":String(selectedDomain===item.domain)});const heading=serviceNode("span",{class:"gift-domain-card-heading"});heading.append(serviceNode("b",{class:"gift-domain-name"},item.displayDomain||item.domain||"域名信息暂不可用"),serviceNode("small",{},typeLabel(item)));const meta=serviceNode("span",{class:"gift-domain-card-meta"});const expiry=item.expiresAt?(item.daysRemaining!==null&&item.daysRemaining!==undefined?(item.daysRemaining>=0?"剩余 "+item.daysRemaining+" 天":"已到期")+" · "+fmtDate(item.expiresAt):expiryLabel(item.expiresAt)):"长期有效";meta.append(serviceNode("span",{class:"gift-domain-status"},statusLabel(item)),serviceNode("span",{},expiry));card.append(heading,meta,serviceNode("small",{class:"gift-domain-giftable"},blocked?(item.reason||"不可赠送 · 当前状态受限"):"可赠送"));if(blocked)card.setAttribute("aria-disabled","true");card.addEventListener("click",()=>{selectedDomain=item.domain;renderDomains();renderMode();});domainGrid.append(card);}};
        const loadDomains=async()=>{domainState.textContent="正在同步你的域名资产…";try{const data=await apiRequest("/api/v1/domain-gifts/assets");domains=(data.domains||[]).map(x=>({...x,giftable:x.giftable!==false&&["active","registered"].includes(x.status||"active")&&!x.locked}));domainsFresh=true;localStorage.setItem("qtdns-gift-domains-v1",JSON.stringify(domains));if(!selectedDomain||!domains.some(x=>x.domain===selectedDomain))selectedDomain=domains.find(x=>x.giftable)?.domain||"";domainState.textContent=domains.length?"已同步 "+domains.length+" 个域名资产。":"暂未找到名下域名。";renderDomains();renderMode();}catch{domainsFresh=false;domainState.textContent="加载失败，点击重试。";domainGrid.replaceChildren(serviceNode("button",{type:"button",class:"gift-retry"},"加载失败，点击重试"));domainGrid.querySelector("button").addEventListener("click",loadDomains);renderMode();}};
        if(cached.length){domains=cached;selectedDomain=domains.find(x=>x.giftable)?.domain||"";domainState.textContent="已显示缓存，正在更新最新状态…";renderDomains();renderMode();}else modePanel.textContent="正在加载办理选项…";
        const confirm=(title,html,action)=>{pendingAction=action;$g("#giftConfirmSubmit").hidden=false;$g("#giftConfirmCancel").textContent="再检查一下";$g("#giftConfirmTitle").textContent=title;$g("#giftConfirmSummary").innerHTML=html;$g("#giftConfirmDialog").showModal();};
        const closeConfirm=()=>{$g("#giftConfirmDialog").close();pendingAction=null;};
        $g("#giftConfirmClose").addEventListener("click",closeConfirm);$g("#giftConfirmCancel").addEventListener("click",closeConfirm);$g("#giftConfirmSubmit").addEventListener("click",async()=>{if(!pendingAction)return;const btn=$g("#giftConfirmSubmit");btn.disabled=true;btn.textContent="处理中…";try{await pendingAction();closeConfirm();}catch(e){toast(e.message||"操作未完成，请稍后重试");}finally{btn.disabled=false;btn.textContent="确认提交";}});
        const renderMode=()=>{modePanel.replaceChildren();const asset=selected();const canUse=domainsFresh&&asset&&asset.giftable!==false&&["active","registered"].includes(asset.status||"active")&&!asset.locked;
          if(mode==="internal"){
            const form=serviceNode("form",{class:"gift-form"});form.innerHTML='<div class="gift-form-heading"><b>站内好友赠送</b><small>接收方确认后，域名归属将转移至对方账号。</small></div><label>接收方用户编号（本站数字 ID）<input name="recipient" inputmode="numeric" maxlength="20" placeholder="输入数字用户编号" required></label><button type="button" class="secondary-button" data-recipient-check>查询接收方</button><div class="gift-recipient-preview" data-recipient-preview>查询后显示接收方昵称与账号状态。</div><label>赠送说明<textarea name="note" maxlength="200" rows="2" placeholder="可填写赠送用途"></textarea></label><div class="gift-quick-notes"><button type="button" data-note="友情赠送">友情赠送</button><button type="button" data-note="活动奖励">活动奖励</button><button type="button" data-note="测试使用">测试使用</button></div><div class="gift-preview" data-gift-preview>请选择可赠送的域名。</div><button type="submit" '+(!canUse?'disabled':'')+'>预览并提交赠送申请</button><output aria-live="polite"></output>';
            const recipientInput=form.elements.recipient,preview=form.querySelector("[data-recipient-preview]"),out=form.querySelector("output");form.querySelector("[data-recipient-check]").addEventListener("click",async()=>{const id=recipientInput.value.trim();preview.textContent="正在查询接收方…";currentRecipient=null;try{const data=await apiRequest("/api/v1/domain-gifts/recipient?id="+encodeURIComponent(id));currentRecipient=data.recipient;preview.textContent="接收方："+(currentRecipient.name||"QT DNS 用户")+" · ID "+currentRecipient.id+" · 状态："+currentRecipient.status;}catch(e){preview.textContent=e.message||"未找到有效账号，请检查编号。";}});
            form.querySelectorAll("[data-note]").forEach(b=>b.addEventListener("click",()=>{form.elements.note.value=b.dataset.note;}));
            form.addEventListener("submit",e=>{e.preventDefault();const id=recipientInput.value.trim(),assetNow=selected();if(!assetNow||!canUse){out.textContent="请选择状态正常且可赠送的域名。";return;}if(!/^\d{4,20}$/.test(id)){out.textContent="请输入有效的数字用户编号。";return;}if(!currentRecipient||currentRecipient.id!==id){out.textContent="请先查询并确认接收方账号。";return;}if(currentRecipient.id===String(safeUser?.id||"")){out.textContent="不能赠送给自己。";return;}const note=form.elements.note.value.trim();confirm("确认站内赠送",`<p><b>${escapeHtml(assetNow.domain)}</b></p><p>接收方：${escapeHtml(currentRecipient.name)}（${escapeHtml(currentRecipient.id)}）</p><p>赠送说明：${escapeHtml(note||"未填写")}</p><p>接收方确认后，域名将转至对方账号；后续冻结与回收规则继续生效。</p>`,async()=>{const result=await apiRequest("/api/v1/domain-gifts",{method:"POST",headers:{"Idempotency-Key":crypto.randomUUID()},body:{domain:assetNow.domain,recipientId:id,note}});out.textContent="赠送申请已提交，等待接收方确认。";toast("赠送申请已提交");await Promise.all([loadRecords(),loadDomains()]);});});modePanel.append(form);
          }else if(mode==="external"){
            const form=serviceNode("div",{class:"gift-form"});form.innerHTML='<div class="gift-form-heading"><b>正式域名转出</b><small>仅支持本人名下的正式域名；免费二级域名不支持外部转出。</small></div><div class="gift-transfer-readiness"></div><button type="button" data-auth-code '+(!canUse||!asset||typeLabel(asset)!=="正式域名"?'disabled':'')+'>获取转移码</button><div class="gift-auth-code" hidden><b>转移码已获取</b><code></code><button type="button" data-copy-auth>复制转移码</button><p>请在其他服务平台发起转入。转出完成后，本站将不再提供解析、冻结或回收管理。</p></div><output aria-live="polite"></output>';
            const ready=form.querySelector(".gift-transfer-readiness"),btn=form.querySelector("[data-auth-code]"),out=form.querySelector("output");if(!asset)ready.textContent="请选择正式域名。";else if(typeLabel(asset)!=="正式域名")ready.textContent="二级域名归平台所有，不支持转出到其他服务平台。";else ready.textContent=canUse?"域名状态正常，正在以当前账号核验转出条件。":"当前域名状态不满足转出条件。";
            btn.addEventListener("click",()=>confirm("确认获取正式域名转移码",`<p><b>${asset.domain}</b></p><p>转移码是域名控制凭据。获取后请仅提交给你信任的目标服务平台。</p><p>转出完成后，本站将不再提供该域名的解析、冻结或回收管理。</p>`,async()=>{btn.disabled=true;out.textContent="正在核验转出条件…";try{const result=await apiRequest("/api/v1/domain-transfers/auth-code",{method:"POST",body:{domain:asset.domain}});currentAuthCode=result.authCode;const box=form.querySelector(".gift-auth-code");box.hidden=false;box.querySelector("code").textContent=currentAuthCode.length>8?currentAuthCode.slice(0,3)+"••••"+currentAuthCode.slice(-3):"••••••";box.querySelector("[data-copy-auth]").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(currentAuthCode);toast("转移码已复制");}catch{toast("复制失败，请手动复制");}});out.textContent=result.expiresAt?"有效期至："+fmtDate(result.expiresAt):"转移码已获取，请妥善保管。";toast("转移码已获取");await loadRecords();}catch(e){out.textContent="当前服务暂不可用，请稍后重试。";}finally{btn.disabled=false;}}));modePanel.append(form);
          }else{
            const form=serviceNode("form",{class:"gift-form"});form.innerHTML='<div class="gift-form-heading"><b>生成好友领取链接</b><small>好友进入 QT DNS 并绑定账号后领取；链接仅可使用一次。</small></div><label>有效期<select name="validHours"><option value="1">1 小时</option><option value="24" selected>24 小时</option><option value="72">3 天</option><option value="168">7 天</option></select></label><div class="gift-preview">领取成功后域名归好友账号所有，仍受本站规则约束。</div><button type="submit" '+(!canUse?'disabled':'')+'>生成一次性领取链接</button><output aria-live="polite"></output><div class="gift-link-result" hidden></div>';
            form.addEventListener("submit",e=>{e.preventDefault();if(!canUse||!asset)return;confirm("生成一次性领取链接",`<p><b>${asset.domain}</b></p><p>有效期：${form.elements.validHours.value} 小时</p><p>链接仅能成功领取一次，领取后自动失效。</p>`,async()=>{const result=await apiRequest("/api/v1/domain-gifts/links",{method:"POST",body:{domain:asset.domain,validHours:Number(form.elements.validHours.value)}});currentLink=result.link;const box=form.querySelector(".gift-link-result");box.hidden=false;box.replaceChildren(serviceNode("b",{},"领取链接已生成"),serviceNode("input",{readonly:"readonly",value:currentLink.url,ariaLabel:"一次性领取链接"}));const copy=serviceNode("button",{type:"button"},"复制领取链接");copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(currentLink.url);toast("领取链接已复制");}catch{toast("复制失败，请手动复制");}});box.append(copy,serviceNode("p",{},"有效期至："+fmtDate(currentLink.expiresAt)+" · 限领取 1 次"));form.querySelector("output").textContent="链接已生成，请发送给好友。";await loadRecords();});});modePanel.append(form);
          }
        };
        const renderRecords=()=>{recordList.replaceChildren();const q=$g("#giftRecordSearch").value.trim().toLowerCase(),f=$g("#giftRecordFilter").value;const rows=records.filter(x=>(!f||x.status===f)&&(!q||(x.domain+" "+x.note+" "+x.recipientId+" "+x.senderId).toLowerCase().includes(q)));for(const item of rows){const card=serviceNode("article",{class:"gift-record-card"}),head=serviceNode("div",{class:"gift-record-heading"});head.append(serviceNode("b",{},item.domain),serviceNode("span",{class:"gift-status-badge gift-status-"+item.status},({pending_confirmation:"待确认",completed:"已完成",rejected:"已拒绝",cancelled:"已撤销",expired:"已过期",transfer_code_issued:"已获取转移码"}[item.status]||"处理中")));card.append(head,serviceNode("p",{},typeLabel(item)+" · "+(item.role==="recipient"?"收到赠送":"发起申请")+" · "+fmtDate(item.createdAt)),serviceNode("p",{},"接收方："+String(item.recipientId||"—")+" · "+(item.note||item.maskedAuthCode||"未填写说明")));const actions=serviceNode("div",{class:"gift-record-actions"});const detail=serviceNode("button",{type:"button",class:"secondary-button"},"查看详情");detail.addEventListener("click",()=>{pendingAction=null;$g("#giftConfirmSubmit").hidden=true;$g("#giftConfirmCancel").textContent="关闭";$g("#giftConfirmTitle").textContent="申请详情";$g("#giftConfirmSummary").innerHTML=`<p><b>${escapeHtml(item.domain)}</b></p><p>类型：${escapeHtml(typeLabel(item))}</p><p>状态：${escapeHtml(item.status)}</p><p>发起方：${escapeHtml(item.senderId||item.userId||"—")}</p><p>接收方：${escapeHtml(item.recipientId||"—")}</p><p>时间：${escapeHtml(fmtDate(item.createdAt))}</p><p>说明：${escapeHtml(item.note||"未填写")}</p>`;$g("#giftConfirmDialog").showModal();});actions.append(detail);const copyDomain=serviceNode("button",{type:"button",class:"secondary-button"},"复制域名");copyDomain.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(item.domain);toast("域名已复制");}catch{toast("复制失败，请手动复制");}});actions.append(copyDomain);if(item.role==="recipient"&&item.status==="pending_confirmation"){const accept=serviceNode("button",{type:"button"},"确认接收"),reject=serviceNode("button",{type:"button",class:"secondary-button"},"拒绝");accept.addEventListener("click",()=>confirm("确认接收域名",`<p><b>${escapeHtml(item.domain)}</b></p><p>确认后域名归属将转移至你的账号。</p>`,async()=>{await apiRequest("/api/v1/domain-gifts/"+item.id+"/accept",{method:"POST",body:{}});toast("域名已转入你的账号");await Promise.all([loadRecords(),loadDomains()]);}));reject.addEventListener("click",()=>apiRequest("/api/v1/domain-gifts/"+item.id+"/reject",{method:"POST",body:{}}).then(()=>loadRecords()).catch(e=>toast(e.message||"操作失败")));actions.append(accept,reject);}else if(item.role==="sender"&&item.status==="pending_confirmation"){const cancel=serviceNode("button",{type:"button",class:"secondary-button"},"撤销申请");cancel.addEventListener("click",()=>apiRequest("/api/v1/domain-gifts/"+item.id+"/cancel",{method:"POST",body:{}}).then(()=>loadRecords()).catch(e=>toast(e.message||"操作失败")));actions.append(cancel);}card.append(actions);recordList.append(card);}for(const link of linkItems){const card=serviceNode("article",{class:"gift-record-card"});card.append(serviceNode("div",{class:"gift-record-heading"},link.domain),serviceNode("p",{},"好友领取链接 · "+(link.status==="active"?"有效":link.status==="expired"?"已过期":"已失效")+" · 兑换码："+(link.tokenHint||"已隐藏")+" · 到期："+fmtDate(link.expiresAt)));if(link.status==="active"){const revoke=serviceNode("button",{type:"button",class:"secondary-button"},"撤销链接");revoke.addEventListener("click",async()=>{await apiRequest("/api/v1/domain-gifts/links/revoke",{method:"POST",body:{id:link.id}});await loadRecords();});card.append(revoke);}recordList.append(card);}if(!rows.length&&!linkItems.length)recordList.append(serviceNode("div",{class:"gift-empty-state"},"还没有赠送或转出记录。选择上方域名，即可开始办理。"));};
        const loadRecords=async()=>{try{const data=await apiRequest("/api/v1/domain-gifts");records=data.items||[];linkItems=data.links||[];renderRecords();}catch{recordList.replaceChildren(serviceNode("div",{class:"empty-card"},"记录加载失败，请点击刷新重试。"));}};
        $g("#giftRefreshDomains").addEventListener("click",loadDomains);$g("#giftDomainSearch").addEventListener("input",renderDomains);$g("#giftDomainTypeFilter").addEventListener("change",renderDomains);$g("#giftDomainStatusFilter").addEventListener("change",renderDomains);$g("#giftRecordSearch").addEventListener("input",renderRecords);$g("#giftRecordFilter").addEventListener("change",renderRecords);$g("#giftRefreshRecords").addEventListener("click",loadRecords);
        shell.querySelectorAll("[data-gift-mode]").forEach(tab=>tab.addEventListener("click",()=>{mode=tab.dataset.giftMode;shell.querySelectorAll("[data-gift-mode]").forEach(x=>{const active=x===tab;x.classList.toggle("active",active);x.setAttribute("aria-selected",String(active));});renderMode();}));
        const incomingToken=new URLSearchParams(location.search).get("gift");if(incomingToken){mode="link";shell.querySelector('[data-gift-mode="link"]').click();const claim=serviceNode("div",{class:"gift-form gift-incoming-claim"});claim.append(serviceNode("b",{},"你收到一份域名领取邀请"),serviceNode("p",{},"绑定当前 QT DNS 账号后即可领取，领取后链接自动失效。"));const take=serviceNode("button",{type:"button"},"确认绑定并领取");take.addEventListener("click",async()=>{take.disabled=true;try{const result=await apiRequest("/api/v1/domain-gifts/claim",{method:"POST",body:{token:incomingToken}});toast("领取成功："+result.item.domain);history.replaceState({},"",location.pathname+"#service");await Promise.all([loadDomains(),loadRecords()]);}catch(e){toast(e.message||"领取未完成，请稍后重试");}finally{take.disabled=false;}});claim.append(take);modePanel.prepend(claim);}
        loadDomains();loadRecords();
      }else if(key==="transfer"){
        const page=serviceNode("section",{class:"transfer-page"});
        page.innerHTML=`
        <section class="transfer-hero"><div class="transfer-hero-top"><a href="#home" class="transfer-back"><svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6M9 12h12"/></svg>返回首页</a><b>QT DNS</b></div><div class="transfer-title-row"><div><h2>域名转入</h2><p>填写域名与转移码，校验条件后提交转入申请并查询进度。</p></div><svg viewBox="0 0 32 32"><path d="M16 4v17m-6-6 6 6 6-6M5 22v5h22v-5"/></svg></div><div class="transfer-capabilities"><span>进度可查</span><span>EPP 安全校验</span><span>自动续期说明</span><span>失败可重提</span></div></section>
        <section class="transfer-steps"><div class="active"><i>1</i><span>填写信息</span></div><b></b><div><i>2</i><span>条件校验</span></div><b></b><div><i>3</i><span>确认提交</span></div><b></b><div><i>4</i><span>跟踪进度</span></div></section>
        <section class="transfer-card"><header><div><h3>转入信息</h3><p>请填写完整域名及原服务平台提供的授权码</p></div><small>必填信息</small></header>
        <label class="transfer-field"><span>转入域名</span><div class="transfer-input-wrap"><input id="transferDomain" inputmode="url" autocomplete="url" autocapitalize="none" spellcheck="false" placeholder="example.com 或 晴天.中国" maxlength="253"><button type="button" data-clear="transferDomain">清空</button></div><small>支持完整正式域名；自动识别网址前缀与中文域名。</small><output id="transferDomainState">等待输入域名</output></label>
        <label class="transfer-field"><span>转移码 <em>EPP / Auth Code</em></span><div class="transfer-input-wrap"><input id="transferAuthCode" type="password" autocomplete="new-password" autocapitalize="off" spellcheck="false" maxlength="256" placeholder="粘贴原服务平台提供的转移码"><button type="button" id="transferCodeToggle">显示</button><button type="button" data-clear="transferAuthCode">清空</button></div><small>仅在服务端加密保存与安全处理，页面不会明文回显；提交后仅显示脱敏标记。</small><output id="transferCodeState">等待输入转移码</output></label>
        <label class="transfer-field"><span>转入年限 / 续期说明</span><select id="transferYears" aria-label="选择转入年限"><option value="1" selected>1 年</option></select><small>转入默认按 1 年周期办理，具体到期时间以提交结果和系统显示为准。</small></label>
        <label class="transfer-field"><span>补充说明 <em>选填</em></span><textarea id="transferDetails" maxlength="500" rows="3" placeholder="可填写相关情况或办理备注"></textarea><small class="transfer-count"><span id="transferDetailsCount">0</span>/500</small></label></section>
        <section class="transfer-card"><header><div><h3>条件校验与报价</h3><p>提交前请先确认域名满足转入条件</p></div><small id="transferQuoteState">等待域名校验</small></header><details class="transfer-condition-details"><summary aria-expanded="false"><span>条件校验与费用说明</span><span>展开查看</span></summary><div class="transfer-condition"><b>实时转入条件与费用</b><p id="transferQuoteText">输入正式域名后，系统将实时校验转入条件与费用；暂不可查询时请稍后重试。</p><p id="transferPreflightText">域名解锁状态将在提交前由系统进一步核验；当前页面不会显示未经确认的结果。</p></div></details><label class="transfer-confirm-check" for="transferEligibility"><input id="transferEligibility" type="checkbox"><span>我已确认域名注册满 60 天、已解除转移锁、已获取有效 EPP 转移码，不在 60 天转移锁定期内，且原服务平台未拒绝转出。</span></label><button id="transferSubmitReason" class="transfer-disabled-reason" type="button" aria-live="polite">请填写有效域名、转移码并确认转入条件。</button><button id="transferSubmit" class="transfer-submit" type="button" disabled>提交转入申请</button><p class="transfer-no-charge">转入周期：1 年（最终以转入成功后的到期时间为准）。提交申请不会触发域名购买、扣款或 DNS 修改。</p></section>
        <section class="transfer-records"><header><div><h3>转入申请记录</h3><p>按域名或申请编号查找办理进度</p></div><button type="button" id="transferRefresh">刷新</button></header><div class="transfer-record-tools"><input id="transferRecordSearch" type="search" placeholder="搜索域名 / 申请编号"><select id="transferRecordFilter"><option value="">全部状态</option><option value="pending_review">待处理</option><option value="transferring">转移中</option><option value="completed">已转入</option><option value="failed">失败</option><option value="cancelled">已取消</option></select></div><div id="transferRecordList"><div class="transfer-skeleton"></div><div class="transfer-skeleton"></div></div><p id="transferRecordState" role="status">正在读取申请记录…</p></section>
        <section class="transfer-rules" aria-label="转入规则与说明"><h3>转入规则与说明</h3><details class="transfer-rule-item"><summary aria-expanded="false">转入条件</summary><div><p>域名通常需注册满 60 天，状态正常且未锁定；需获取有效 EPP / Auth Code，并解除转移锁。部分域名后缀可能另有要求。</p></div></details><details class="transfer-rule-item"><summary aria-expanded="false">费用与续期</summary><div><p>转入默认按 1 年周期办理，具体到期时间以提交结果和系统显示为准。</p></div></details><details class="transfer-rule-item"><summary aria-expanded="false">等待周期</summary><div><p>转入一般需等待数天。办理期间请勿同时续费或修改域名联系人等关键信息。</p></div></details><details class="transfer-rule-item"><summary aria-expanded="false">安全提示</summary><div><p>转移码属于敏感凭据，仅用于本次转入，请勿在非本平台渠道泄露；本页不明文回显。</p></div></details><details class="transfer-rule-item"><summary aria-expanded="false">失败与重新提交</summary><div><p>申请未受理或条件不满足时不会产生购买或扣款；失败后可修正条件重新提交。</p></div></details><p class="transfer-support">官方客服：<b>平台客服入口</b></p></section><p class="transfer-footer-note">QT DNS · 晴天域礼 | 请妥善保管域名授权信息。</p>
        <dialog id="transferConfirmDialog" class="transfer-dialog"><div><button id="transferDialogClose" type="button">×</button><small>提交前确认</small><h3>确认提交转入申请？</h3><div id="transferConfirmSummary"></div><p>请确认域名可转出且授权码有效。提交后进入待处理队列，不代表已完成转移。</p><button id="transferDialogCancel" class="transfer-secondary" type="button">返回修改</button><button id="transferDialogConfirm" class="transfer-submit" type="button">确认提交</button></div></dialog>
        <dialog id="transferCancelDialog" class="transfer-dialog"><div><button id="transferCancelClose" type="button">×</button><h3>撤销转入申请</h3><p>确认撤销这条尚未完成的申请？</p><button id="transferCancelNo" class="transfer-secondary" type="button">暂不撤销</button><button id="transferCancelYes" class="transfer-submit" type="button">确认撤销</button></div></dialog><dialog id="transferRetryDialog" class="transfer-dialog"><div><button id="transferRetryClose" type="button">×</button><h3>重新提交转入申请</h3><p>如需更正转移码，请填写新的 EPP / Auth Code；留空则沿用已加密保存的转移码。</p><input id="transferRetryCode" type="password" autocomplete="new-password" maxlength="50" placeholder="新的转移码（选填）"><button id="transferRetryNo" class="transfer-secondary" type="button">返回</button><button id="transferRetryYes" class="transfer-submit" type="button">确认重新提交</button></div></dialog><dialog id="transferSuccessDialog" class="transfer-dialog"><div><h3>申请已提交</h3><p>已收到申请，当前状态为待处理。</p><div id="transferSuccessSummary"></div><button id="transferSuccessCopy" class="transfer-secondary" type="button">复制申请编号</button><button id="transferSuccessClose" class="transfer-secondary" type="button">返回办理页</button><button id="transferSuccessView" class="transfer-submit" type="button">查看进度</button></div></dialog>`;
        root.append(page);
        const $t=q=>page.querySelector(q),domainInput=$t("#transferDomain"),codeInput=$t("#transferAuthCode"),submit=$t("#transferSubmit"),recordList=$t("#transferRecordList");
        const pools=["shuji.cc.cd","xiaochu.de5.net","lynli.kz.ci","mtproxy.de5.net","socks5.kz.ci","lynli.de5.net"];
        const parseDomain=value=>{let raw=String(value||"").trim().replace(/^https?:\/\//i,"").replace(/^www\./i,"").split(/[/?#]/)[0].replace(/\.$/,"");if(!raw)return {status:"empty"};let d="";try{d=new URL("http://"+raw).hostname.toLowerCase();}catch{return {status:"invalid"};}if(!d||d.length>253||d.split(".").length<2||d.split(".").some(x=>!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))||!/^(?:[a-z]{2,}|xn--[a-z0-9-]{2,})$/i.test(d.split(".").at(-1)))return {status:"invalid"};if(pools.some(x=>d===x||d.endsWith("."+x)))return {status:"secondary",domain:d};return {status:"valid",domain:d};};
        const codeValid=()=>/^[\x21-\x7e]{1,50}$/.test(codeInput.value.trim()),maskCode=v=>v.length>8?v.slice(0,2)+"••••"+v.slice(-2):"••••••";
        let rows=[],busy=false,lastTransferId="";const labels={pending_review:"待处理",queued_for_manual_delivery:"待处理",submitting:"待处理",transferring:"转移中",completed:"已转入",failed:"失败",cancelled:"已取消"};
        const validate=()=>{const d=parseDomain(domainInput.value),c=codeValid(),ok=d.status==="valid"&&c&&$t("#transferEligibility").checked&&!busy,ds=$t("#transferDomainState"),cs=$t("#transferCodeState");ds.className="transfer-validation "+(d.status==="valid"?"is-valid":d.status==="empty"?"is-pending":"is-invalid");ds.textContent=d.status==="valid"?"格式正确 · "+d.domain:d.status==="secondary"?"疑似二级域名不可转入":d.status==="empty"?"等待输入域名":"格式错误，请输入完整正式域名";cs.className="transfer-validation "+(c?"is-valid":codeInput.value?"is-invalid":"");cs.textContent=c?"转移码格式正确":codeInput.value?"转移码格式不符（1–50 位可见字符）":"等待输入转移码";submit.disabled=!ok;$t("#transferSubmitReason").textContent=ok?"信息完整，可以提交。":d.status==="secondary"?"免费二级域名基础池不支持转入。":d.status==="invalid"?"请修正域名格式。":!c?"请输入有效转移码。":!$t("#transferEligibility").checked?"请确认域名满足转入条件。":"正在提交，请勿重复操作。";return {d,c,ok};};
        const loadTransferQuote=async(sequence=++quoteSequence)=>{const d=parseDomain(domainInput.value),state=$t("#transferQuoteState"),text=$t("#transferQuoteText");if(d.status!=="valid"){state.textContent="等待域名校验";text.textContent="输入正式域名后读取实时转入报价。";return;}state.textContent="正在查询…";text.textContent="正在读取实时转入报价…";try{const q=await apiRequest("/api/v1/domain-transfers/in/quote?domain="+encodeURIComponent(d.domain));if(sequence!==quoteSequence)return;state.textContent="实时报价";text.textContent="转入费用："+q.quote.amount+" "+q.quote.currency+"（"+q.quote.years+" 年）";}catch{if(sequence!==quoteSequence)return;state.textContent="暂不可读取";text.textContent="暂时无法查询转入条件，可提交申请后由系统复核。";}};let quoteTimer=null,quoteSequence=0;const safeQuote=async()=>{const sequence=++quoteSequence;await loadTransferQuote(sequence);};domainInput.addEventListener("blur",safeQuote);domainInput.addEventListener("input",()=>{validate();quoteSequence++;clearTimeout(quoteTimer);quoteTimer=setTimeout(safeQuote,500);});codeInput.addEventListener("input",validate);$t("#transferEligibility").addEventListener("change",validate);
        page.querySelectorAll("[data-clear]").forEach(b=>b.addEventListener("click",()=>{const x=$t("#"+b.dataset.clear);x.value="";x.dispatchEvent(new Event("input"));x.focus();}));
        $t("#transferCodeToggle").addEventListener("click",()=>{const show=codeInput.type==="password";codeInput.type=show?"text":"password";$t("#transferCodeToggle").textContent=show?"隐藏":"显示";});
        $t("#transferDetails").addEventListener("input",()=>{$t("#transferDetailsCount").textContent=String($t("#transferDetails").value.length);});
        $t("#transferSubmitReason").addEventListener("click",()=>{const d=parseDomain(domainInput.value),message=$t("#transferSubmitReason").textContent;toast(message);if(d.status!=="valid"){domainInput.focus();domainInput.scrollIntoView({behavior:"smooth",block:"center"});}else if(!codeValid()){codeInput.focus();codeInput.scrollIntoView({behavior:"smooth",block:"center"});}else $t("#transferEligibility").focus();});
        page.querySelectorAll(".transfer-page details").forEach(item=>{const summary=item.querySelector("summary");const sync=()=>summary.setAttribute("aria-expanded",String(item.open));summary.addEventListener("click",event=>{event.preventDefault();item.open=!item.open;sync();});item.addEventListener("toggle",sync);sync();});
        $t(".transfer-back").addEventListener("click",e=>{e.preventDefault();showTab("home");});
        const render=()=>{recordList.replaceChildren();const q=$t("#transferRecordSearch").value.trim().toLowerCase(),f=$t("#transferRecordFilter").value,list=rows.filter(x=>(!f||x.status===f)&&(!q||(x.domain+" "+x.id).toLowerCase().includes(q)));if(!list.length){const empty=serviceNode("div",{class:"transfer-empty"});empty.innerHTML='<svg viewBox="0 0 64 64"><path d="M12 18h40v34H12zM20 18v-6h24v6M20 31h24M20 39h16"/></svg><b>'+(rows.length?"没有匹配的申请记录":"还没有转入申请")+'</b><p>'+(rows.length?"请调整搜索词或状态筛选。":"填写上方域名与转移码，完成确认后即可发起申请；进度会显示在这里。")+'</p>';recordList.append(empty);return;}for(const x of list){const card=serviceNode("article",{class:"transfer-record-card"}),head=serviceNode("div",{class:"transfer-record-card-head"});head.append(serviceNode("b",{},x.domain),serviceNode("span",{class:"transfer-status"},labels[x.status]||"待处理"));card.append(head,serviceNode("p",{},"申请编号："+x.id),serviceNode("p",{},"提交时间："+new Date(x.createdAt).toLocaleString()+" · "+(x.years||1)+" 年"),serviceNode("p",{},"转移码："+(x.maskedAuthCode||"已加密保存")+" · "+(x.estimatedCompletion||"等待进度更新")));if(x.failReason)card.append(serviceNode("p",{},"处理说明："+x.failReason));const acts=serviceNode("div",{class:"transfer-record-actions"}),detail=serviceNode("details",{class:"transfer-record-detail"}),detailSummary=serviceNode("summary",{},"查看详情"),detailBody=serviceNode("div",{class:"transfer-record-detail-body"}),copy=serviceNode("button",{type:"button",class:"transfer-secondary"},"复制编号");detailSummary.setAttribute("aria-expanded","false");detailBody.append(serviceNode("p",{},"域名："+x.domain),serviceNode("p",{},"申请编号："+x.id),serviceNode("p",{},"当前状态："+(labels[x.status]||"待处理")),serviceNode("p",{},"提交时间："+new Date(x.createdAt).toLocaleString()),serviceNode("p",{},"转移码："+(x.maskedAuthCode||"已加密保存")),serviceNode("p",{},"进度："+(x.estimatedCompletion||"等待系统更新")));if(x.failReason)detailBody.append(serviceNode("p",{},"处理说明："+x.failReason));detail.append(detailSummary,detailBody);detailSummary.addEventListener("click",event=>{event.preventDefault();detail.open=!detail.open;detailSummary.setAttribute("aria-expanded",String(detail.open));});detail.addEventListener("toggle",()=>detailSummary.setAttribute("aria-expanded",String(detail.open)));copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(x.id);toast("申请编号已复制");}catch{toast("复制失败，请手动复制申请编号");}});acts.append(detail,copy);if(["pending_review","queued_for_manual_delivery"].includes(x.status)){const cancel=serviceNode("button",{type:"button",class:"transfer-secondary"},"撤销申请");cancel.addEventListener("click",()=>{pendingCancelId=x.id;$t("#transferCancelDialog").showModal();});acts.append(cancel);}if(x.status==="failed"){const retry=serviceNode("button",{type:"button",class:"transfer-secondary"},"重新提交");retry.addEventListener("click",()=>{pendingRetryId=x.id;$t("#transferRetryCode").value="";$t("#transferRetryDialog").showModal();});acts.append(retry);}card.append(acts);recordList.append(card);}};
        const loadRows=async()=>{const refresh=$t("#transferRefresh");refresh.disabled=true;$t("#transferRecordState").textContent="正在读取申请记录…";recordList.innerHTML='<div class="transfer-skeleton"></div><div class="transfer-skeleton"></div>';try{const d=await apiRequest("/api/v1/domain-transfers/in");rows=d.items||[];$t("#transferRecordState").textContent="已同步 "+rows.length+" 条申请记录";render();}catch{recordList.replaceChildren(serviceNode("div",{class:"transfer-empty"},"申请记录暂时无法加载，请点击刷新重试。"));$t("#transferRecordState").textContent="加载失败";}finally{refresh.disabled=false;}};
        $t("#transferRecordSearch").addEventListener("input",render);$t("#transferRecordFilter").addEventListener("change",render);$t("#transferRefresh").addEventListener("click",loadRows);
        let pendingCancelId="",pendingRetryId="";
        const cancelDialog=$t("#transferCancelDialog"),retryDialog=$t("#transferRetryDialog");
        $t("#transferCancelClose").addEventListener("click",()=>close(cancelDialog));$t("#transferCancelNo").addEventListener("click",()=>close(cancelDialog));
        $t("#transferCancelYes").addEventListener("click",async()=>{if(!pendingCancelId)return;const b=$t("#transferCancelYes");b.disabled=true;b.textContent="正在撤销…";try{await apiRequest("/api/v1/domain-transfers/in/"+encodeURIComponent(pendingCancelId)+"/cancel",{method:"POST",body:{}});toast("申请已撤销");close(cancelDialog);pendingCancelId="";await loadRows();}catch(e){toast(e.message||"撤销失败，请稍后重试");}finally{b.disabled=false;b.textContent="确认撤销";}});
        $t("#transferRetryClose").addEventListener("click",()=>close(retryDialog));$t("#transferRetryNo").addEventListener("click",()=>close(retryDialog));
        $t("#transferRetryYes").addEventListener("click",async()=>{if(!pendingRetryId)return;const b=$t("#transferRetryYes"),replacement=$t("#transferRetryCode").value.trim();if(replacement&&!/^[\x21-\x7e]{1,50}$/.test(replacement)){toast("转移码格式不符，请检查后重试");$t("#transferRetryCode").focus();return;}b.disabled=true;b.textContent="正在提交…";try{await apiRequest("/api/v1/domain-transfers/in/"+encodeURIComponent(pendingRetryId)+"/retry",{method:"POST",body:replacement?{authCode:replacement}:{}});toast("已重新提交");close(retryDialog);pendingRetryId="";await loadRows();}catch(e){toast(e.message||"请检查转移码后重试");}finally{b.disabled=false;b.textContent="确认重新提交";}});
        for(const d of [cancelDialog,retryDialog])d.addEventListener("click",e=>{if(e.target===d)close(d);});

        const confirmDialog=$t("#transferConfirmDialog"),successDialog=$t("#transferSuccessDialog"),close=d=>{if(d.open)d.close();};
        $t("#transferDialogClose").addEventListener("click",()=>close(confirmDialog));$t("#transferDialogCancel").addEventListener("click",()=>close(confirmDialog));
        $t("#transferSubmit").addEventListener("click",()=>{const v=validate();if(!v.ok)return;$t("#transferConfirmSummary").replaceChildren(serviceNode("p",{},"域名："+v.d.domain),serviceNode("p",{},"转移码："+maskCode(codeInput.value.trim())),serviceNode("p",{},"转入周期：1 年（最终以转入成功后的到期时间为准）"),serviceNode("p",{},"等待周期：一般需数天，以系统记录为准"));confirmDialog.showModal();});
        $t("#transferDialogConfirm").addEventListener("click",async()=>{if(busy)return;const v=validate();if(!v.ok){close(confirmDialog);return;}busy=true;validate();const b=$t("#transferDialogConfirm");b.disabled=true;b.textContent="正在提交…";try{const d=await apiRequest("/api/v1/domain-transfers/in",{method:"POST",headers:{"Idempotency-Key":crypto.randomUUID()},body:{domain:v.d.domain,authCode:codeInput.value.trim(),years:Number($t("#transferYears").value)||1,details:$t("#transferDetails").value}});lastTransferId=d.item.id;codeInput.value="";$t("#transferEligibility").checked=false;$t("#transferDetails").value="";$t("#transferDetailsCount").textContent="0";close(confirmDialog);$t("#transferSuccessSummary").replaceChildren(serviceNode("p",{},"域名："+d.item.domain),serviceNode("p",{},"申请编号："+d.item.id),serviceNode("p",{},"当前状态："+String(d.notice||"已受理")));successDialog.showModal();await loadRows();}catch(e){toast(e.message||"申请未提交，请检查信息后重试");}finally{busy=false;b.disabled=false;b.textContent="确认提交";validate();}});
        $t("#transferSuccessCopy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(lastTransferId);toast("申请编号已复制");}catch{toast("复制失败，请在结果卡中手动复制编号");}});$t("#transferSuccessClose").addEventListener("click",()=>close(successDialog));$t("#transferSuccessView").addEventListener("click",()=>{close(successDialog);$t("#transferRecordList").scrollIntoView({behavior:"smooth",block:"start"});});for(const d of [confirmDialog,successDialog])d.addEventListener("click",e=>{if(e.target===d)close(d);});
        validate();loadRows();
      }else if(key==="gift-legacy-disabled"){
        const hint=serviceNode("p",{class:"commerce-status"},"请使用域名赠送独立办理页。");root.append(hint);
      }else if(key==="mail"){
        const page=serviceNode("section",{class:"mail-workspace mail-onboarding"});
        page.innerHTML=[
          '<header class="mail-hero mail-hero-clean"><p>开通企业或个人域名邮箱，支持收发、别名与转发。</p><div class="mail-steps"><span>01 选择域名</span><i></i><span>02 开通邮箱</span><i></i><span>03 配置解析</span><i></i><span>04 完成使用</span></div></header>',
          '<section class="mail-home-card"><div class="mail-home-heading"><div><h3>我的邮箱</h3><p data-mail-home-count>我的邮箱 0</p></div><button type="button" data-mail-invite>邀请好友兑好礼</button></div><div class="mail-home-tools"><label><span>输入转移 / 兑换码</span><input type="text" data-mail-transfer-code maxlength="160" placeholder="粘贴好友分享的兑换码"></label><button type="button" data-mail-claim-code>确认兑换</button><button type="button" data-mail-register>+ 注册新邮箱</button></div><div class="mail-home-account"><b>账户资料与安全设置</b><button type="button" data-mail-account-settings>账户资料</button><button type="button" data-mail-client-settings>密码 / 客户端设置</button><small>客户端连接参数按实际支持能力展示。</small></div></section>',
          '<section class="mail-resource-card"><div class="mail-section-head"><div><h3>邮箱资源额度</h3><p data-mail-quota-count>当前已用邮箱位 0 / 5</p></div></div><p data-mail-quota-capacity>容量使用 0 GB；每个邮箱默认配额 1 GB。</p><p data-mail-quota-pricing>超出免费额度需使用积分兑换；积分不足时暂不开放。</p></section>',
          '<section class="mail-domain-availability"><div class="mail-section-head"><div><h3>可用邮箱域名</h3><p>以下域名当前统一展示为待配置状态。</p></div></div><div class="mail-domain-status-grid"><article><b>shuji.cc.cd</b><span>待配置 · 登录后开通 · 暂未启用</span></article><article><b>xiaochu.de5.net</b><span>待配置 · 登录后开通 · 暂未启用</span></article><article><b>mtproxy.de5.net</b><span>待配置 · 登录后开通 · 暂未启用</span></article></div></section>',
          '<nav class="mail-mode-tabs" role="tablist" aria-label="邮箱服务"><button type="button" role="tab" aria-selected="true" data-mode="mailbox">开通邮箱</button><button type="button" role="tab" aria-selected="false" data-mode="forward">邮件转发 / 别名</button><button type="button" role="tab" aria-selected="false" data-mode="external">绑定已有邮箱</button></nav>',
          '<section class="mail-panel" data-panel="mailbox"><div class="mail-section-head"><div><h3>开通域名邮箱</h3><p>为自己的域名创建独立邮箱账号</p></div></div><label class="mail-field">选择本人域名<input type="search" data-mail-domain-search placeholder="搜索域名"><select data-mail-domain><option value="">请选择本人域名</option></select><small data-domain-hint>仅显示当前账号名下的域名</small></label><div class="mail-domain-summary" data-domain-summary>选择域名后查看域名状态与解析方式。</div><label class="mail-field">管理员邮箱前缀<div class="mail-address-input"><input data-mail-prefix maxlength="31" autocomplete="off" autocapitalize="none" value="admin" placeholder="admin"><span data-mail-suffix>@选择域名</span></div><small>可使用自定义名称；系统会检查格式与占用情况。</small></label><div class="mail-preview"><small>邮箱地址预览</small><b data-mail-preview>admin@选择域名</b></div><label class="mail-field">邮箱容量<select data-mail-capacity><option value="1073741824">1 GB</option><option value="5368709120">5 GB（需额外积分）</option><option value="10737418240">10 GB（需额外积分）</option></select></label><div class="mail-provider-state" data-provider-state><b>邮箱服务正在准备</b><p>服务开放后即可创建账号，并获得一次性登录密码。</p></div><label class="mail-accept"><input type="checkbox" data-mail-accept><span>我已了解域名解析配置要求及邮箱使用规范。</span></label><button type="button" class="mail-primary" data-mailbox-create disabled>立即开通</button><p class="mail-inline-note" data-mailbox-note>请先选择域名并确认开通须知。</p><section class="mail-dns-card"><div class="mail-section-head"><div><b>域名解析与生效检测</b><p data-dns-summary>开通前可查看当前解析记录。</p></div><button type="button" class="mail-refresh" data-dns-refresh aria-label="刷新解析">↻</button></div><div data-dns-checks class="mail-dns-checks"></div><div data-dns-records></div><button type="button" class="mail-text-button" data-dns-check disabled>暂未启用</button></section></section>',
          '<section class="mail-panel" data-panel="forward" hidden><div class="mail-section-head"><div><h3>邮件转发 / 别名</h3><p>使用域名地址接收邮件，并转发至你的常用邮箱</p></div></div><label class="mail-field">选择本人域名<select data-alias-domain><option value="">请选择本人域名</option></select></label><label class="mail-field">邮箱前缀<div class="mail-address-input"><input data-alias-prefix maxlength="31" placeholder="contact"><span data-alias-suffix>@选择域名</span></div></label><div class="mail-preview"><small>转发地址预览</small><b data-alias-preview>contact@选择域名</b></div><label class="mail-field">转发目标邮箱<input type="email" data-mail-target maxlength="254" placeholder="name@example.com" autocomplete="email"><small>邮件将转发至此地址；该地址不是本平台登录账号。</small></label><button type="button" class="mail-primary" data-forward-create disabled>创建转发规则</button><p class="mail-inline-note" data-forward-note>请填写有效地址并选择可用域名。</p></section>',
          '<section class="mail-panel" data-panel="external" hidden><div class="mail-section-head"><div><h3>绑定已有邮箱</h3><p>将已有邮箱与本平台账户关联</p></div></div><div class="mail-provider-state"><b>该项服务暂未开放</b><p>开放后可通过安全授权完成绑定，不需要在本页面填写邮箱密码。</p></div><button type="button" class="mail-primary" disabled>暂不可办理</button></section>',
          '<section class="mail-records"><div class="mail-section-head"><div><h3>邮箱账号与转发规则</h3><p>查看账号状态、容量与管理操作</p></div><button type="button" class="mail-refresh" data-mail-refresh aria-label="刷新记录">↻</button></div><div class="mail-record-tools"><input type="search" data-mail-search placeholder="搜索邮箱地址或域名"><select data-mail-kind><option value="">全部类型</option><option value="mailbox">域名邮箱</option><option value="forward">转发 / 别名</option></select><select data-mail-status><option value="">全部状态</option><option value="active">已开通</option><option value="pending_verification">处理中</option><option value="disabled">已停用</option><option value="frozen">已冻结</option></select></div><div data-mail-list><div class="mail-empty"><b>暂无邮箱账号</b><p>开通邮箱或创建转发规则后，将在这里统一管理。</p></div></div></section>',
          '<details class="mail-rules"><summary aria-expanded="false"><span>域名邮箱使用说明</span><span class="mail-chevron">⌄</span></summary><div><p>域名需属于当前账号且状态正常。冻结或回收时，关联邮箱与转发规则将同步停用；恢复后按原状态恢复服务。</p><p>邮件服务生效需完成 MX、SPF、DKIM、DMARC 检测。只有服务回执与检测均通过，才会显示已开通。</p><p>官方客服：<b>平台客服入口</b></p></div></details>',
          '<dialog class="mail-confirm-dialog"><div class="hosting-dialog-body"><h3 data-confirm-title>确认开通</h3><p data-confirm-copy>请核对域名和邮箱地址。</p><div class="hosting-dialog-actions"><button type="button" data-confirm-cancel>返回修改</button><button type="button" data-confirm-yes>确认开通</button></div></div></dialog><dialog class="mail-result-dialog"><div class="hosting-dialog-body"><h3 data-result-title>办理结果</h3><div data-result-body></div><div class="hosting-dialog-actions"><button type="button" data-result-close>关闭</button></div></div></dialog>'
        ].join("");
        root.append(page);
        const $=sel=>page.querySelector(sel),domain=$("[data-mail-domain]"),aliasDomain=$("[data-alias-domain]"),prefix=$("[data-mail-prefix]"),target=$("[data-mail-target]"),create=$("[data-mailbox-create]"),aliasCreate=$("[data-forward-create]"),list=$("[data-mail-list]"),confirm=$(".mail-confirm-dialog"),result=$(".mail-result-dialog");
        let assets=[],items=[],provider={},quota={},dnsResult=null,pendingAction=null;
        const reserved=new Set(["root","abuse","webmaster","support","hostmaster","mailer-daemon"]),aliasReserved=new Set(["admin","postmaster","root","abuse","webmaster","support","hostmaster","mailer-daemon"]);
        const validPrefix=v=>/^[a-z0-9](?:[a-z0-9._-]{0,29}[a-z0-9])?$/.test(v)&&!v.includes("..")&&!reserved.has(v);
        const validAliasPrefix=v=>validPrefix(v)&&!aliasReserved.has(v);
        const validEmail=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
        const chosen=()=>assets.find(x=>x.domain===domain.value),aliasChosen=()=>assets.find(x=>x.domain===aliasDomain.value);
        const blocked=x=>!x||x.giftable===false||x.available===false||x.locked||["frozen","reclaimed","expired","restricted","suspended"].includes(String(x.status||"").toLowerCase());
        const domainLabel=x=>!x?"请选择域名":blocked(x)?(x.reason||"该域名当前不可办理"):(x.expiresAt?"有效期至 "+new Date(x.expiresAt).toLocaleDateString():"域名状态正常");
        const domainOptions=()=>{const q=$("[data-mail-domain-search]").value.trim().toLowerCase();for(const sel of [domain,aliasDomain]){const old=sel.value;sel.replaceChildren(new Option("请选择本人域名",""));for(const x of assets){if(q&&sel===domain&&!String(x.domain).toLowerCase().includes(q))continue;const opt=new Option(x.domain+" · "+(x.type==="secondary"?"免费二级域名":"正式域名")+" · "+domainLabel(x),x.domain);opt.disabled=blocked(x);sel.add(opt);}if(old&&[...sel.options].some(o=>o.value===old))sel.value=old;}};
        const preview=()=>{const x=chosen(),p=prefix.value.trim().toLowerCase();$("[data-mail-suffix]").textContent="@"+(x?.domain||"选择域名");$("[data-mail-preview]").textContent=(p||"admin")+"@"+(x?.domain||"选择域名");const a=aliasChosen(),ap=$("[data-alias-prefix]").value.trim().toLowerCase();$("[data-alias-suffix]").textContent="@"+(a?.domain||"选择域名");$("[data-alias-preview]").textContent=(ap||"contact")+"@"+(a?.domain||"选择域名");$("[data-domain-hint]").textContent=x?domainLabel(x):"仅显示当前账号名下的域名";$("[data-domain-summary]").textContent=x?(blocked(x)?domainLabel(x):(x.control==="cloud_managed"?"该域名支持自动化解析检测。":"该域名需按解析指引添加记录。")):"选择域名后查看域名状态与解析方式。";};
        const validate=()=>{const x=chosen(),p=prefix.value.trim().toLowerCase(),accepted=$("[data-mail-accept]").checked,ready=Boolean(provider.mailboxEnabled),occupied=Boolean(x&&items.some(v=>v.domain===x.domain&&(v.prefix||v.alias||String(v.address||"").split("@")[0])===p&&v.status!=="deleted")),ok=Boolean(ready&&!blocked(x)&&validPrefix(p)&&!occupied&&accepted);create.disabled=!ok;$("[data-mailbox-note]").textContent=!x?"请选择本人名下的域名。":blocked(x)?domainLabel(x):!validPrefix(p)?"邮箱前缀格式无效或为保留名称。":occupied?"该邮箱地址已存在。":!accepted?"请先勾选开通确认。":!ready?"服务准备中，暂不可开通。":"信息已通过检查，可以立即开通。";preview();const a=aliasChosen(),ap=$("[data-alias-prefix]").value.trim().toLowerCase(),t=target.value.trim(),aliasOccupied=Boolean(a&&items.some(v=>v.domain===a.domain&&(v.alias||String(v.address||"").split("@")[0])===ap&&v.status!=="deleted")),aliasOk=Boolean(provider.aliasEnabled&&!blocked(a)&&validAliasPrefix(ap)&&!aliasOccupied&&validEmail(t));aliasCreate.disabled=!aliasOk;$("[data-forward-note]").textContent=!a?"请选择本人名下的域名。":blocked(a)?domainLabel(a):!validAliasPrefix(ap)?"邮箱前缀格式无效或为保留名称。":aliasOccupied?"该转发地址已存在。":!validEmail(t)?"请输入有效的转发目标邮箱。":!provider.aliasEnabled?"服务准备中，暂不可创建转发规则。":"信息已通过检查，可以创建转发规则。";};
        const renderChecks=()=>{const host=$("[data-dns-checks]");host.replaceChildren();const c=dnsResult?.checks||{};for(const [k,label] of [["mx","MX"],["spf","SPF"],["dkim","DKIM"],["dmarc","DMARC"]])host.append(serviceNode("span",{class:"mail-dns-check "+(c[k]?"is-good":"is-pending")},label+" · "+(c[k]?"通过":"未通过")));$("[data-dns-summary]").textContent=!chosen()?"选择域名后查看解析状态。":dnsResult?.verified?"解析已生效，邮件服务正在按实际状态更新。":"请按下方记录指引配置域名解析，检测通过后即可继续。";};
        const loadDns=async()=>{const x=chosen();dnsResult=null;$("[data-dns-records]").replaceChildren();renderChecks();$("[data-dns-check]").disabled=!x;if(!x)return;try{const [records,check]=await Promise.all([apiRequest("/api/v1/email/dns/records?domain="+encodeURIComponent(x.domain)),apiRequest("/api/v1/email/dns?domain="+encodeURIComponent(x.domain))]);dnsResult=check;const host=$("[data-dns-records]");host.replaceChildren();const rows=[...(records.required||[]),...(records.items||[])];if(!rows.length)host.append(serviceNode("p",{class:"mail-inline-note"},"当前没有可展示的解析记录。"));for(const r of rows){const line=serviceNode("div",{class:"mail-dns-row"});line.append(serviceNode("b",{} ,String(r.type||"TXT")+" · "+String(r.name||"@")),serviceNode("span",{},String(r.content||"记录值以服务提供为准")));const copy=serviceNode("button",{type:"button",class:"mail-text-button"},"复制记录值");copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(String(r.content||""));toast("记录值已复制");}catch{toast("复制失败，请手动复制");}});line.append(copy);host.append(line);}renderChecks();}catch{$("[data-dns-summary]").textContent="解析状态暂时无法读取，请稍后刷新。";}};
        const loadStatus=async()=>{try{const [s,a,q]=await Promise.all([apiRequest("/api/v1/email/status"),apiRequest("/api/v1/domain-gifts/assets"),apiRequest("/api/v1/email/quota")]);provider=s.provider||{};quota=q||{};$("[data-mail-quota-count]").textContent="当前已用邮箱位 "+Number(quota.usedSlots||0)+" / "+Number(quota.slotLimit||5)+"（邮箱账号与别名合计）";const gb=n=>(Number(n||0)/1073741824).toFixed(2);$("[data-mail-quota-capacity]").textContent="容量已用 "+gb(quota.capacityUsedBytes)+" GB；已分配 "+gb(quota.capacityAssignedBytes||quota.capacityBytesDefault||1073741824)+" GB。每个邮箱默认配额 1 GB。";$("[data-mail-quota-pricing]").textContent="免费额度外：每增加 1 个邮箱位 "+Number(quota.extraSlotPoints||500)+" 积分；每增加 1 GB 容量（30 天）"+Number(quota.extraCapacityPointsPerGb||500)+" 积分。当前积分 "+Number(quota.pointsBalance||0)+"。";const remote=s.domains||[];assets=(a.domains||[]).map(x=>({...x,...remote.find(y=>y.domain===x.domain)}));domainOptions();if(!domain.value){const first=assets.find(x=>!blocked(x));if(first)domain.value=first.domain;}if(!aliasDomain.value&&domain.value)aliasDomain.value=domain.value;const ready=Boolean(provider.mailboxEnabled);$("[data-provider-state]").innerHTML="<b>"+(ready?"邮箱服务可用":"待配置，登录后开通，暂未启用")+"</b><p>"+(ready?"填写管理员邮箱前缀并确认后即可开通。":"当前仅展示可用域名，真实开通暂未启用，不会创建未实际开通的邮箱。")+"</p>";validate();await loadDns();}catch{$("[data-provider-state]").innerHTML="<b>暂时无法读取邮箱服务</b><p>请稍后刷新重试。</p>";validate();}};
        const showResult=(title,copy)=>{$("[data-result-title]").textContent=title;$("[data-result-body]").textContent=copy;result.showModal();};
        const confirmAction=(title,copy,fn,yes)=>{pendingAction=fn;$("[data-confirm-title]").textContent=title;$("[data-confirm-copy]").textContent=copy;$("[data-confirm-yes]").textContent=yes||"确认";confirm.showModal();};
        const loadRecords=async()=>{list.replaceChildren(serviceNode("div",{class:"mail-empty"},"正在读取邮箱记录…"));try{const [m,r]=await Promise.all([apiRequest("/api/v1/email/records"),apiRequest("/api/v1/mail-routes")]);items=[...(m.items||[]),...(r.items||[])];$("[data-mail-home-count]").textContent="我的邮箱 "+items.filter(x=>x.kind==="mailbox"&&x.status!=="deleted").length;renderRecords();validate();}catch{list.replaceChildren(serviceNode("p",{class:"mail-inline-note"},"邮箱记录暂时无法加载。"),serviceNode("button",{type:"button",class:"mail-text-button"},"重试"));list.lastChild.addEventListener("click",loadRecords);}};
                const openMailboxRegistration=()=>{page.querySelector('[data-mode="mailbox"]').click();page.querySelector('[data-panel="mailbox"]').scrollIntoView({behavior:"smooth",block:"start"});};
const renderRecords=()=>{list.replaceChildren();const q=$("[data-mail-search]").value.trim().toLowerCase(),kind=$("[data-mail-kind]").value,st=$("[data-mail-status]").value;const rows=items.filter(x=>(!kind||(x.kind==="mailbox"?"mailbox":"forward")===kind)&&(!st||x.status===st)&&(!q||((x.address||"")+" "+(x.domain||"")).toLowerCase().includes(q)));if(!rows.length){const empty=serviceNode("div",{class:"mail-empty"}),icon=serviceNode("div",{class:"mail-empty-icon"});icon.innerHTML="<svg viewBox=\"0 0 64 64\" width=\"64\" height=\"64\" aria-hidden=\"true\"><rect x=\"8\" y=\"15\" width=\"48\" height=\"34\" rx=\"6\" fill=\"none\" stroke=\"#3478f6\" stroke-width=\"2.5\"/><path d=\"m10 18 22 17 22-17\" fill=\"none\" stroke=\"#625fe7\" stroke-width=\"2.5\" stroke-linecap=\"round\"/><path d=\"M5 32h3m48 0h3\" stroke=\"#625fe7\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg>";empty.append(icon,serviceNode("b",{},items.length?"没有匹配的记录":"创建你的第一个邮箱"),serviceNode("p",{},items.length?"请调整搜索条件或筛选状态。":"注册邮箱后即可在这里收发和管理邮件。"));if(!items.length){const action=serviceNode("button",{type:"button",class:"mail-primary"},"+ 注册新邮箱");action.addEventListener("click",openMailboxRegistration);empty.append(action);}list.append(empty);return;}for(const x of rows){const isBox=x.kind==="mailbox",address=x.address||x.displayAddress||((x.alias||x.prefix||"")+"@"+x.domain),card=serviceNode("article",{class:"mail-record-card"}),head=serviceNode("div",{class:"mail-record-top"}),left=serviceNode("div",{});left.append(serviceNode("b",{},address),serviceNode("small",{},x.domain||""));head.append(left,serviceNode("span",{class:"mail-record-badge"},({active:"已开通",pending_verification:"处理中",disabled:"已停用",frozen:"已冻结",deleted:"已删除"}[x.status]||"处理中")));card.append(head,serviceNode("p",{class:"mail-record-meta"},(isBox?"域名邮箱":"转发 / 别名")+(x.capacityBytes?" · 容量 "+Math.round(x.capacityBytes/1073741824)+" GB":"")+(x.capacityExpiresAt?" · 扩容到期 "+new Date(x.capacityExpiresAt).toLocaleDateString():"")+(x.targetStatus?" · 目标邮箱"+(x.targetStatus==="verified"?"已验证":"待验证"):"")+(x.expiresAt?" · 到期 "+new Date(x.expiresAt).toLocaleDateString():"")));const actions=serviceNode("div",{class:"mail-record-actions"}),add=(label,fn,disabled=false)=>{const b=serviceNode("button",{type:"button",class:"mail-action-button"},label);b.disabled=disabled;b.addEventListener("click",fn);actions.append(b);};if(isBox){const currentCapacity=Number(x.capacityBytes||1073741824);if(currentCapacity<5368709120)add("升级至 5 GB",()=>confirmAction("升级邮箱容量","将邮箱容量升级至 5 GB，需扣除 "+(Math.max(0,Math.ceil((5368709120-1073741824)/1073741824)-Math.ceil((currentCapacity-1073741824)/1073741824))*Number(quota.extraCapacityPointsPerGb||500))+" 积分（有效 30 天）。",async()=>{await apiRequest("/api/v1/email/mailboxes/"+encodeURIComponent(x.id)+"/upgrade",{method:"POST",headers:{"Idempotency-Key":crypto.randomUUID()},body:{capacityBytes:5368709120}});await loadRecords();await loadStatus();},"确认扩容"));if(currentCapacity<10737418240)add("升级至 10 GB",()=>confirmAction("升级邮箱容量","将邮箱容量升级至 10 GB，需扣除 "+(Math.max(0,Math.ceil((10737418240-1073741824)/1073741824)-Math.ceil((currentCapacity-1073741824)/1073741824))*Number(quota.extraCapacityPointsPerGb||500))+" 积分（有效 30 天）。",async()=>{await apiRequest("/api/v1/email/mailboxes/"+encodeURIComponent(x.id)+"/upgrade",{method:"POST",headers:{"Idempotency-Key":crypto.randomUUID()},body:{capacityBytes:10737418240}});await loadRecords();await loadStatus();},"确认扩容"));add("进入邮箱",async()=>{try{const r=await apiRequest("/api/v1/email/webmail/sso?mailbox="+encodeURIComponent(x.id));if(!r.url)throw Error("邮箱入口暂不可用。");location.href=r.url;}catch(e){toast(e.message||"邮箱入口暂不可用。");}},x.status!=="active");add("重置密码",()=>confirmAction("重置邮箱密码","确认后将生成一次性新密码，请及时保存。",async()=>{const r=await apiRequest("/api/v1/email/mailboxes/"+encodeURIComponent(x.id)+"/reset-password",{method:"POST",body:{}}),pw=r.result?.password;showResult("新密码已生成",pw?pw+"\n请妥善保存，此密码仅展示一次。":"服务未返回可展示的新密码。");await loadRecords();},"确认重置"));add(x.status==="disabled"?"启用":"停用",()=>confirmAction(x.status==="disabled"?"启用邮箱":"停用邮箱","确认更改该邮箱的使用状态？",async()=>{await apiRequest("/api/v1/email/mailboxes/"+encodeURIComponent(x.id)+"/"+(x.status==="disabled"?"resume":"suspend"),{method:"POST",body:{}});await loadRecords();},"确认"));}else{add("修改转发",()=>{const form=serviceNode("form",{class:"mail-inline-edit"}),input=serviceNode("input",{type:"email",required:"required",value:x.target||"",placeholder:"新的转发目标邮箱"}),save=serviceNode("button",{type:"submit",class:"mail-action-button"},"保存"),cancel=serviceNode("button",{type:"button",class:"mail-action-button"},"取消");form.append(input,save,cancel);card.append(form);cancel.addEventListener("click",()=>form.remove());form.addEventListener("submit",async e=>{e.preventDefault();if(!validEmail(input.value.trim()))return toast("请输入有效邮箱地址");save.disabled=true;try{await apiRequest("/api/v1/mail-routes/"+encodeURIComponent(x.id),{method:"PATCH",body:{target:input.value.trim()}});await loadRecords();toast("转发目标已更新，等待验证。");}catch(err){toast(err.message||"更新未完成");}finally{save.disabled=false;}});});add(x.status==="disabled"?"启用":"停用",async()=>{await apiRequest("/api/v1/mail-routes/"+encodeURIComponent(x.id),{method:"PATCH",body:{status:x.status==="disabled"?"pending_verification":"disabled"}});await loadRecords();});}add("删除",()=>confirmAction("删除邮箱记录","删除后该地址将停止使用，确认继续？",async()=>{if(isBox)await apiRequest("/api/v1/email/mailboxes/"+encodeURIComponent(x.id)+"/delete",{method:"POST",body:{}});else await apiRequest("/api/v1/mail-routes/"+encodeURIComponent(x.id),{method:"DELETE",body:{}});await loadRecords();},"确认删除"));card.append(actions);list.append(card);}};
        $("[data-mail-register]").addEventListener("click",openMailboxRegistration);
        $("[data-mail-invite]").addEventListener("click",()=>openService("points"));
        $("[data-mail-account-settings]").addEventListener("click",()=>document.querySelector('[data-tab="me"]')?.click());
        $("[data-mail-client-settings]").addEventListener("click",()=>toast("密码可在邮箱记录中重置；客户端连接参数暂未开放。"));
        $("[data-mail-claim-code]").addEventListener("click",async()=>{const token=$("[data-mail-transfer-code]").value.trim(),button=$("[data-mail-claim-code]");if(!token)return toast("请先输入有效兑换码。");button.disabled=true;try{const result=await apiRequest("/api/v1/domain-gifts/claim",{method:"POST",headers:{"Idempotency-Key":crypto.randomUUID()},body:{token}});toast("领取成功："+String(result.item?.domain||""));$("[data-mail-transfer-code]").value="";await Promise.all([loadStatus(),loadRecords()]);}catch(error){toast(error.message||"兑换未完成，请稍后重试。");}finally{button.disabled=false;}});
        $("[data-confirm-cancel]").addEventListener("click",()=>{pendingAction=null;confirm.close();});
        $("[data-confirm-yes]").addEventListener("click",async()=>{if(!pendingAction)return;const fn=pendingAction;pendingAction=null;const b=$("[data-confirm-yes]");b.disabled=true;try{confirm.close();await fn();toast("操作已完成");}catch(e){toast(e.message||"操作未完成");}finally{b.disabled=false;b.textContent="确认";}});
        $("[data-result-close]").addEventListener("click",()=>result.close());
        page.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>{page.querySelectorAll("[data-mode]").forEach(x=>x.setAttribute("aria-selected",String(x===b)));page.querySelectorAll("[data-panel]").forEach(x=>x.hidden=x.dataset.panel!==b.dataset.mode);}));
        domain.addEventListener("change",()=>{preview();loadDns();validate();});aliasDomain.addEventListener("change",validate);prefix.addEventListener("input",validate);$("[data-mail-domain-search]").addEventListener("input",domainOptions);$("[data-mail-accept]").addEventListener("change",validate);$("[data-alias-prefix]").addEventListener("input",validate);target.addEventListener("input",validate);
        create.addEventListener("click",()=>{const x=chosen(),p=prefix.value.trim().toLowerCase();confirmAction("确认开通域名邮箱",p+"@"+x.domain+"\n将创建邮箱并生成一次性初始密码。",async()=>{create.disabled=true;const r=await apiRequest("/api/v1/email/mailboxes",{method:"POST",headers:{"Idempotency-Key":crypto.randomUUID()},body:{domain:x.domain,prefix:p,capacityBytes:Number($("[data-mail-capacity]").value)}}),mailbox=r.item||r.mailbox||r,password=r.oneTimePassword||r.password||"",mailboxId=mailbox.id||r.id;if(!mailboxId)throw Error("邮箱已创建，但收件箱入口暂不可用，请从邮箱记录重试。");const entry=await apiRequest("/api/v1/email/webmail/sso?mailbox="+encodeURIComponent(mailboxId));if(!entry.url)throw Error("邮箱已创建，但收件箱入口暂不可用，请从邮箱记录重试。");showResult("邮箱已创建",(mailbox.address||p+"@"+x.domain)+"\n状态："+(mailbox.status==="active"?"已开通":"处理中")+(password?"\n一次性初始密码："+password+"\n请立即保存。":"")+"\n正在进入收件箱…");await loadRecords();await loadStatus();window.setTimeout(()=>{location.href=entry.url;},3500);},"确认开通");});
        aliasCreate.addEventListener("click",()=>{const x=aliasChosen(),p=$("[data-alias-prefix]").value.trim().toLowerCase();confirmAction("确认创建转发规则",p+"@"+x.domain+" → "+target.value.trim(),async()=>{const r=await apiRequest("/api/v1/mail-routes",{method:"POST",headers:{"Idempotency-Key":crypto.randomUUID()},body:{domain:x.domain,alias:p,target:target.value.trim(),mode:"forward"}});showResult("转发规则已提交",(r.item?.address||p+"@"+x.domain)+"\n当前状态："+(r.item?.status==="active"?"已生效":"处理中"));await loadRecords();},"确认创建");});
        $("[data-dns-check]").disabled=true;
        $("[data-dns-refresh]").addEventListener("click",loadDns);$("[data-mail-refresh]").addEventListener("click",()=>{loadStatus();loadRecords();});$("[data-mail-search]").addEventListener("input",renderRecords);$("[data-mail-kind]").addEventListener("change",renderRecords);$("[data-mail-status]").addEventListener("change",renderRecords);
        const rules=$(".mail-rules"),summary=rules.querySelector("summary");summary.addEventListener("click",e=>{e.preventDefault();rules.open=!rules.open;summary.setAttribute("aria-expanded",String(rules.open));});
        loadStatus();loadRecords();
      }else if(key==="points"){
        let snapshot={products:[],points:0,claimCredits:0,mailUsage:{usedSlots:0,slotLimit:5,capacityAssignedBytes:1073741824},mailboxes:[],redemptions:[],checkins:[]},ledgerRows=[],redemptionRows=[],checkinRows=[],category="all",recordPage=1;
        const categories=[ ["all","全部"],["domain_duration","域名时长"],["mail_quota","邮箱与配额"],["other","其他"] ];
        const section=(title,desc)=>{const box=serviceNode("section",{class:"points-section"});box.append(serviceNode("div",{class:"points-section-heading"},title),serviceNode("p",{class:"points-muted"},desc));root.append(box);return box;};
        const asset=serviceNode("section",{class:"points-assets"}),assetGrid=serviceNode("div",{class:"points-asset-grid"});
        const assetItem=(label,id,value="读取中")=>{const box=serviceNode("div",{class:"points-asset-item"});box.append(serviceNode("small",{},label),serviceNode("b",{id},value));assetGrid.append(box);};
        asset.append(serviceNode("div",{class:"points-section-heading"},"我的积分资产"));assetItem("当前积分","pointsBalance","0");assetItem("可领取资格","pointsCredits","0 次");assetItem("可用邮箱位","pointsSlots","0 / 5");assetItem("容量配额","pointsCapacity","1.00 GB");asset.append(assetGrid);root.append(asset);
        const signBox=section("群内签到","每日限一次 · +10 积分"),signRow=serviceNode("div",{class:"points-sign-row"}),sign=serviceNode("a",{href:"#",class:"points-primary points-group-link"},"进入官方交流群签到");sign.addEventListener("click",openOfficialGroup);signRow.append(sign);signBox.append(signRow);
        const goodsBox=section("积分好物","选择商品并确认兑换，积分扣减与权益发放以服务端记录为准。"),goodsToolbar=serviceNode("div",{class:"points-toolbar"}),goodsSearch=serviceNode("input",{type:"search",placeholder:"搜索商品名称或说明","aria-label":"搜索积分商品"}),goodsRefresh=serviceNode("button",{type:"button",class:"points-quiet"},"刷新商品");goodsToolbar.append(goodsSearch,goodsRefresh);const categoryBar=serviceNode("div",{class:"points-category-bar"});categories.forEach(([value,label])=>{const b=serviceNode("button",{type:"button",class:"points-category"+(value==="all"?" is-active":""),"data-category":value},label);b.addEventListener("click",()=>{category=value;categoryBar.querySelectorAll("button").forEach(x=>x.classList.toggle("is-active",x.dataset.category===value));renderProducts();});categoryBar.append(b);});const productList=serviceNode("div",{class:"points-product-grid"});goodsBox.append(goodsToolbar,categoryBar,productList);
        const recordsBox=section("我的记录","积分变动、商品兑换与群内签到均读取当前账号的真实记录。"),recordToolbar=serviceNode("div",{class:"points-toolbar"}),recordSearch=serviceNode("input",{type:"search",placeholder:"搜索记录原因、商品或日期","aria-label":"搜索积分记录"}),recordFilter=serviceNode("select",{"aria-label":"记录类型筛选"}),recordStatus=serviceNode("select",{"aria-label":"记录状态筛选"});recordFilter.innerHTML='<option value="all">全部记录</option><option value="points">积分变动</option><option value="redeem">商品兑换</option><option value="checkin">群内签到</option>';recordStatus.innerHTML='<option value="all">全部状态</option><option value="succeeded">已完成</option><option value="pending">处理中</option><option value="failed">未完成</option><option value="rolled_back">已回退</option>';const recordRefresh=serviceNode("button",{type:"button",class:"points-quiet"},"刷新记录");recordToolbar.append(recordSearch,recordFilter,recordStatus,recordRefresh);const recordList=serviceNode("div",{class:"points-record-list"}),loadMore=serviceNode("button",{type:"button",class:"points-quiet points-load-more"},"加载更多记录");recordsBox.append(recordToolbar,recordList,loadMore);
        const rules=serviceNode("details",{class:"points-rules"}),summary=serviceNode("summary",{},"积分与权益规则");rules.append(summary);const rulesBody=serviceNode("div",{class:"points-rules-body"});[["领取资格","首次签到获得 1 次领取资格；累计签到 7 天升 60 天，累计 30 天升 90 天。"],["冻结与回收","退出指定官方交流群后冻结权益，24 小时内未恢复群成员身份将回收。"],["域名时长","300 积分兑换 90 天领取资格；500 积分兑换 180 天领取资格。"],["邮箱位","默认最多 5 个邮箱位；兑换 500 积分可增加 1 次额外邮箱位，实际开通仍以邮箱服务状态为准。"],["容量扩展","默认容量 1 GB；500 积分可兑换 1 GB 扩展 30 天，到期后自动恢复基础容量。"],["公平使用","异常账号、刷号或重复设备可能触发风控；退出受监控交流群后，域名权益按规则冻结，超过宽限期将回收。"],["官方客服","如需协助，请联系官方客服 平台客服入口。"]].forEach(([h,t])=>{const item=serviceNode("div",{class:"points-rule-item"});item.append(serviceNode("b",{},h),serviceNode("p",{},t));rulesBody.append(item);});rules.append(rulesBody);root.append(rules);
        const resultDialog=serviceNode("dialog",{class:"points-result-dialog"}),resultPanel=serviceNode("div",{class:"points-result-panel"}),resultTitle=serviceNode("h3",{},"兑换结果"),resultBody=serviceNode("p",{class:"points-muted"},""),resultActions=serviceNode("div",{class:"points-result-actions"}),resultClose=serviceNode("button",{type:"button",class:"points-quiet"},"关闭"),resultHistory=serviceNode("button",{type:"button",class:"points-primary"},"查看记录"),resultDomains=serviceNode("button",{type:"button",class:"points-quiet"},"去我的域名"),resultQuota=serviceNode("button",{type:"button",class:"points-quiet"},"查看配额");resultActions.append(resultHistory,resultDomains,resultQuota,resultClose);resultPanel.append(resultTitle,resultBody,resultActions);resultDialog.append(resultPanel);root.append(resultDialog);resultClose.addEventListener("click",()=>resultDialog.close());resultHistory.addEventListener("click",()=>{resultDialog.close();recordsBox.scrollIntoView({behavior:"smooth",block:"start"});recordFilter.value="redeem";renderRecords();});resultDomains.addEventListener("click",()=>{resultDialog.close();showTab("domains");});resultQuota.addEventListener("click",()=>{resultDialog.close();openService("mail");});
        const svgFor=(icon)=>({"calendar-90":"<svg viewBox='0 0 40 40'><rect x='7' y='9' width='26' height='24' rx='5'/><path d='M13 6v7M27 6v7M7 16h26M14 23h12M14 28h7'/></svg>","calendar-180":"<svg viewBox='0 0 40 40'><rect x='7' y='9' width='26' height='24' rx='5'/><path d='M13 6v7M27 6v7M7 16h26M13 23h14M13 28h14'/></svg>","mail-slot":"<svg viewBox='0 0 40 40'><rect x='5' y='10' width='30' height='21' rx='4'/><path d='m7 13 13 10 13-10M20 5v9M16 10l4 4 4-4'/></svg>",capacity:"<svg viewBox='0 0 40 40'><path d='M8 12h24v21H8zM13 7h14M13 18h14M13 24h9M13 29h7'/><path d='M28 5v9M24 10l4 4 4-4'/></svg>"})[icon]||"<svg viewBox='0 0 40 40'><circle cx='20' cy='20' r='13'/><path d='M20 12v16M12 20h16'/></svg>";
        const fmtGB=n=>(Number(n||0)/1073741824).toFixed(2)+" GB";
        const renderProducts=()=>{productList.replaceChildren();const q=goodsSearch.value.trim().toLowerCase(),rows=(snapshot.products||[]).filter(x=>(category==="all"||x.category===category||category==="other"&&!['domain_duration','mail_quota'].includes(x.category))&&(!q||(String(x.name||"")+" "+String(x.description||"")).toLowerCase().includes(q)));if(!rows.length){productList.append(serviceNode("div",{class:"points-empty"},"没有符合条件的商品"));return;}for(const item of rows){const card=serviceNode("article",{class:"points-product-card"}),top=serviceNode("div",{class:"points-product-top"}),icon=serviceNode("div",{class:"points-product-icon"});icon.innerHTML=svgFor(item.icon);const title=serviceNode("div",{class:"points-product-title"});title.append(serviceNode("b",{},item.name),serviceNode("small",{},item.category==="domain_duration"?"域名时长":item.category==="mail_quota"?"邮箱与配额":"其他权益"));top.append(icon,title);card.append(top,serviceNode("p",{class:"points-product-desc"},item.description||"兑换后按账户权益记录发放。"));const meta=serviceNode("div",{class:"points-product-meta"});meta.append(serviceNode("strong",{},Number(item.points||0)+" 积分"),serviceNode("span",{},Number(item.stock)<0?"库存充足":Number(item.stock)+" 件库存"));if(Number(item.limitPerUser)>0)meta.append(serviceNode("span",{},"每人限兑 "+item.limitPerUser+" 次"));card.append(meta);let mailboxSelect=null;if(item.rewardType==="mail_capacity"){mailboxSelect=serviceNode("select",{"aria-label":"选择扩容邮箱"});mailboxSelect.append(new Option("选择本人已开通的邮箱",""));for(const box of snapshot.mailboxes||[])if(box.status==="active")mailboxSelect.append(new Option(box.address,box.id));card.append(mailboxSelect);}const balance=Number(snapshot.points||0),noMailbox=item.rewardType==="mail_capacity"&&!(snapshot.mailboxes||[]).some(x=>x.status==="active"),unavailable=item.enabled===false||item.available===false||Number(item.stock)===0||balance<Number(item.points||0)||noMailbox,why=item.available===false?(item.unavailableReason||"服务暂未开放"):item.enabled===false?"商品暂未开放":Number(item.stock)===0?"当前无库存":balance<Number(item.points||0)?"积分不足":noMailbox?"暂无可扩容邮箱":"立即兑换",buy=serviceNode("button",{type:"button",class:"points-primary"},why);buy.disabled=unavailable;buy.addEventListener("click",async()=>{if(mailboxSelect&& !mailboxSelect.value){toast("请先选择需要扩容的邮箱");return;}buy.disabled=true;buy.textContent="正在兑换…";try{const payload={productId:item.id};if(mailboxSelect)payload.mailboxId=mailboxSelect.value;const result=await apiRequest("/api/v1/points/redeem",{method:"POST",headers:{"Idempotency-Key":crypto.randomUUID()},body:payload});resultTitle.textContent=result.redemption?.status==="succeeded"?"兑换成功":"暂未完成";resultBody.textContent=item.name+"\n"+(result.redemption?.rewardSummary||"权益已登记")+"\n剩余积分："+Number(result.balance??0)+"\n权益状态："+(result.redemption?.status==="succeeded"?"已记录":"未完成，积分已按记录处理")+(result.redemption?.reward?.capacityExpiresAt?"\n扩容到期："+new Date(result.redemption.reward.capacityExpiresAt).toLocaleString():"");resultDialog.showModal();await refreshAll();}catch(error){const message=String(error.message||"").includes("INSUFFICIENT_POINTS")?"积分不足":"当前兑换未完成，请刷新后重试。";resultTitle.textContent="暂未完成";resultBody.textContent=message;resultDialog.showModal();await refreshAll();}finally{buy.disabled=false;buy.textContent="立即兑换";renderProducts();}});card.append(buy);productList.append(card);}};
        const renderRecords=()=>{recordList.replaceChildren();const q=recordSearch.value.trim().toLowerCase(),filter=recordFilter.value,all=[];if(filter==="all"||filter==="points")for(const x of ledgerRows){if(filter==="all"&&x.reason==="group_daily_checkin")continue;all.push({kind:"points",date:x.createdAt,title:x.productName||({group_daily_checkin:"群内签到奖励",redeem_90_days:"域名时长兑换",redeem_180_days:"域名时长兑换"}[x.reason]||"积分变动"),amount:Number(x.amount||0),detail:({group_daily_checkin:"指定群每日签到奖励",points_redeem:"商品兑换扣减",mail_quota_charge:"邮箱配额兑换",mail_quota_refund:"配额申请未完成，积分已退回",points_redemption_refund:"兑换未完成，积分已退回"}[String(x.reason||"").split(":")[0]]||(String(x.reason||"积分变动").startsWith("points_redeem:")?"商品兑换扣减":String(x.reason||"积分变动"))),status:x.status||"succeeded"});}if(filter==="all"||filter==="redeem")for(const x of redemptionRows)all.push({kind:"redeem",date:x.createdAt,title:x.productName,amount:-Number(x.pointsSpent||0),detail:x.rewardSummary||"权益记录",status:x.status||"pending",expiresAt:x.reward?.capacityExpiresAt});if(filter==="all"||filter==="checkin")for(const x of checkinRows)all.push({kind:"checkin",date:x.createdAt,title:"指定群签到",amount:Number(x.points||10),detail:"每日签到奖励",status:"succeeded"});const rows=all.filter(x=>(recordStatus.value==="all"||x.status===recordStatus.value)&&(!q||(x.title+" "+x.detail+" "+String(x.date||"")).toLowerCase().includes(q))).sort((a,b)=>String(b.date||"").localeCompare(String(a.date||""))),shown=rows.slice(0,recordPage*10);if(!shown.length){const empty=serviceNode("div",{class:"points-empty"});empty.append(serviceNode("div",{class:"points-empty-icon"},"✓"),serviceNode("b",{},"暂时没有记录"),serviceNode("p",{},"完成群内签到或兑换商品后，相关记录会自动显示在这里。"));recordList.append(empty);}for(const x of shown){const card=serviceNode("article",{class:"points-record-card"}),head=serviceNode("div",{class:"points-record-head"});head.append(serviceNode("b",{},x.title),serviceNode("strong",{class:x.amount>0?"is-positive":"is-negative"},(x.amount>0?"+":"")+x.amount+" 积分"));card.append(head,serviceNode("p",{},x.detail),serviceNode("small",{},(x.date?new Date(x.date).toLocaleString():"时间待更新")+" · "+(x.status==="succeeded"?"已完成":x.status==="failed"?"未完成":x.status==="rolled_back"?"已回退":"处理中")+(x.expiresAt?" · 到期 "+new Date(x.expiresAt).toLocaleDateString():"")));recordList.append(card);}loadMore.hidden=shown.length>=rows.length;};
        async function refreshAll(){goodsRefresh.disabled=recordRefresh.disabled=true;try{const [catalog,ledger,redemptions,checkins,quota]=await Promise.all([apiRequest("/api/v1/points/catalog"),apiRequest("/api/v1/points/ledger?page=1&pageSize=100"),apiRequest("/api/v1/points/redemptions"),apiRequest("/api/v1/points/checkins"),apiRequest("/api/v1/email/quota")]);snapshot={...catalog,mailUsage:quota};ledgerRows=ledger.items||[];redemptionRows=redemptions.items||[];checkinRows=checkins.items||[];$("#pointsBalance").textContent=Number(snapshot.points||0).toLocaleString();$("#pointsCredits").textContent=Number(snapshot.claimCredits||0)+" 次";$("#pointsSlots").textContent=Number(quota.remainingSlots??Math.max(0,Number(quota.slotLimit||5)-Number(quota.usedSlots||0)))+" / "+Number(quota.slotLimit||5);$("#pointsCapacity").textContent=fmtGB(quota.capacityAssignedBytes||quota.capacityBytesDefault||1073741824);renderProducts();renderRecords();}catch{productList.replaceChildren(serviceNode("div",{class:"points-empty"},"商城暂时无法加载，请点击刷新重试。"));recordList.replaceChildren(serviceNode("div",{class:"points-empty"},"记录暂时无法加载，请点击刷新重试。"));}finally{goodsRefresh.disabled=recordRefresh.disabled=false;}}
        goodsSearch.addEventListener("input",renderProducts);goodsRefresh.addEventListener("click",refreshAll);recordSearch.addEventListener("input",()=>{recordPage=1;renderRecords();});recordFilter.addEventListener("change",()=>{recordPage=1;renderRecords();});recordStatus.addEventListener("change",()=>{recordPage=1;renderRecords();});recordRefresh.addEventListener("click",refreshAll);loadMore.addEventListener("click",()=>{recordPage++;renderRecords();});refreshAll();
      }
    }catch(err){root.replaceChildren(serviceNode("div",{class:"empty-card"},"当前服务暂时不可用，请稍后重试。"));const retry=serviceNode("button",{type:"button"},"重试");retry.addEventListener("click",()=>openService(key));root.append(retry);}
  }

  const purchaseCart = [];
  const localOrderDrafts = [];
  const recentSearches = [];
  let serverOrders = [];
  let serverDomains = [];
  let searchSequence = 0;
  let currentSearch = null;

  function renderRecentSearches() {
    const list = $("#recentSearchList");
    list.replaceChildren();
    $("#clearRecentSearches").disabled = recentSearches.length === 0;
    if (recentSearches.length === 0) {
      const empty = document.createElement("span");
      empty.className = "recent-search-empty";
      empty.textContent = "暂无查询记录";
      list.append(empty);
      return;
    }

    recentSearches.forEach((domain) => {
      const searchAgain = document.createElement("button");
      searchAgain.type = "button";
      searchAgain.className = "recent-search-chip";
      searchAgain.textContent = domain;
      searchAgain.setAttribute("aria-label", `再次查询 ${domain}`);
      searchAgain.addEventListener("click", () => {
        $("#domainInput").value = domain;
        $("#domainSearchForm").requestSubmit();
      });
      list.append(searchAgain);
    });
  }

  function rememberRecentSearch(domain) {
    const index = recentSearches.indexOf(domain);
    if (index >= 0) recentSearches.splice(index, 1);
    recentSearches.unshift(domain);
    if (recentSearches.length > 5) recentSearches.pop();
    renderRecentSearches();
  }

  function renderPurchaseCart() {
    const list = $("#purchaseCart");
    list.replaceChildren();
    $("#cartCount").textContent = `${purchaseCart.length} 个域名`;
    $("#createOrderDraft").disabled = purchaseCart.length === 0;
    if (purchaseCart.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-card";
      const icon = document.createElement("div");
      icon.className = "empty-icon";
      icon.textContent = "⌕";
      const title = document.createElement("b");
      title.textContent = "清单还是空的";
      const description = document.createElement("p");
      description.textContent = "先搜索域名并加入待购清单；加入不代表已查到可用或已购买。";
      empty.append(icon, title, description);
      list.append(empty);
      return;
    }

    purchaseCart.forEach((item) => {
      const card = document.createElement("article");
      card.className = "commerce-card cart-item";
      const details = document.createElement("div");
      details.className = "commerce-card-details";
      const domain = document.createElement("b");
      domain.textContent = item.domain;
      const meta = document.createElement("small");
      meta.textContent = `${item.years} 年 · ${item.availability}`;
      details.append(domain, meta);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "text-button danger-text";
      remove.textContent = "移除";
      remove.setAttribute("aria-label", `从待购清单移除 ${item.domain}`);
      remove.addEventListener("click", () => {
        const index = purchaseCart.findIndex((entry) => entry.domain === item.domain);
        if (index >= 0) purchaseCart.splice(index, 1);
        renderPurchaseCart();
      });
      card.append(details, remove);
      list.append(card);
    });
  }

  let orderPage=1,orderPageSize=10,orderSearchTimer=null,pendingCancelOrder=null;
  const orderTypeLabels={domain:"域名服务",email_quota:"邮箱与配额",points:"积分兑换",ssl:"SSL 证书",site:"站点部署",sending:"发信服务",monitoring:"监控告警",storage:"对象存储",server:"云服务器"};
  const orderStatusLabels={quoted:"待处理",pending:"待处理",pending_payment:"待支付",pending_provision:"待开通",risk_review:"风控审核中",payment_confirmed:"待处理",charging:"处理中",processing:"处理中",pending_verification:"处理中",pending_dns:"处理中",succeeded:"已完成",active:"已完成",deployed:"已完成",expiring:"即将到期",expired_frozen:"已冻结",reclaimed:"已回收",cancelled:"已取消",expired:"失败",failed:"失败",rolled_back:"已回滚",refunded:"已回滚",disabled:"已取消"};
  function normalizedOrderStatus(value){return orderStatusLabels[String(value||"").toLowerCase()]||"状态待确认";}
  function normalizedOrderType(order){const raw=String(order.kind||order.type||"domain").toLowerCase();if(["storage","object_storage"].includes(raw))return "storage";if(["server","cloud_server","vps"].includes(raw))return "server";if(["email","mailbox","mail_quota","alias","email_quota"].includes(raw))return "email_quota";if(["points","redeem","points_redemption"].includes(raw))return "points";if(["ssl","certificate","certificates"].includes(raw))return "ssl";if(["site","sites","static_site","deployment"].includes(raw))return "site";if(["sending","email_sending","mail_send"].includes(raw))return "sending";if(["monitor","monitoring","alert"].includes(raw))return "monitoring";return "domain";}
  function orderResource(order){const values=[];if(order.domain)values.push(order.domain);if(order.email||order.address)values.push(order.email||order.address);if(order.resource)values.push(order.resource);if(order.storageId)values.push(order.storageId);if(order.instanceId)values.push(order.instanceId);if(order.prefix)values.push(order.prefix);if(order.capacityBytes)values.push((Number(order.capacityBytes)/1073741824)+"GB");if(Array.isArray(order.items))values.push(...order.items.map(x=>x.domain||x.resource||""));return values.filter(Boolean).join(" · ")||"—";}
  function renderOrderList(){
    const list=$("#orderList");if(!list)return;list.replaceChildren();
    const query=$("#orderSearchInput")?.value.trim().toLowerCase()||"",type=$("#orderTypeFilter")?.value||"",state=$("#orderStatusFilter")?.value||"";
    const all=serverOrders.map(order=>({...order,normalizedType:normalizedOrderType(order),normalizedStatus:normalizedOrderStatus(order)}));
    const filtered=all.filter(o=>{const hay=[o.id,o.domain,o.email,o.address,o.resource,o.summary,o.subject,o.description,orderTypeLabels[o.normalizedType]].join(" ").toLowerCase();return(!query||hay.includes(query))&&(!type||o.normalizedType===type)&&(!state||String(o.status||"quoted").toLowerCase()===state||o.normalizedStatus===orderStatusLabels[state]);});
    $("#orderCountLabel").textContent=filtered.length+" 笔订单";
    const shown=filtered.slice(0,orderPage*orderPageSize);
    if(!shown.length){
      const empty=document.createElement("div");empty.className="orders-empty";
      const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 72 72");svg.setAttribute("aria-hidden","true");svg.innerHTML='<rect x="18" y="10" width="36" height="50" rx="7"/><path d="M27 25h18M27 34h18M27 43h11M45 53l5 5 10-12"/>';
      const title=serviceNode("b",{},"还没有匹配的订单"),note=serviceNode("p",{},"提交服务申请后，订单进度会在这里持续更新。"),go=serviceNode("button",{type:"button"},"去选购服务");go.addEventListener("click",()=>showTab("home"));empty.append(svg,title,note,go);list.append(empty);
    }else shown.forEach(order=>{
      const card=document.createElement("article");card.className="orders-card";
      const top=document.createElement("div");top.className="orders-card-top";
      const idbox=document.createElement("div");idbox.className="orders-id";idbox.append(serviceNode("small",{},"订单编号"),serviceNode("b",{},String(order.id||"—")));
      const copy=document.createElement("button");copy.type="button";copy.className="orders-copy";copy.textContent="复制编号";copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(String(order.id||""));toast("订单编号已复制");}catch{toast("复制暂不可用，请长按编号复制");}});
      const badge=document.createElement("span");badge.className="orders-status "+(order.normalizedStatus==="已完成"?"is-success":order.normalizedStatus==="失败"||order.normalizedStatus==="已回滚"?"is-danger":"is-pending");badge.textContent=order.normalizedStatus;
      top.append(idbox,copy,badge);card.append(top);
      const resource=document.createElement("div");resource.className="orders-resource";resource.append(serviceNode("span",{},orderTypeLabels[order.normalizedType]||"服务订单"),serviceNode("b",{},orderResource(order)));card.append(resource);
      const amount=order.pointsSpent!==undefined?String(order.pointsSpent)+" 积分":order.points!==undefined?String(order.points)+" 积分":order.amountUsd!==undefined?("USD "+String(order.amountUsd)):order.amount!==undefined?(String(order.currency||"原始币种")+" "+String(order.amount)):"按服务记录";
      const summary=document.createElement("p");summary.className="orders-summary";summary.textContent=String(order.summary||order.subject||order.description||"处理状态以服务端最新记录为准。");card.append(summary);
      const meta=document.createElement("div");meta.className="orders-meta";meta.textContent="创建："+(order.createdAt?new Date(order.createdAt).toLocaleString():"—")+"  ·  更新："+(order.updatedAt?new Date(order.updatedAt).toLocaleString():"—")+"  ·  "+amount;card.append(meta);
      const actions=document.createElement("div");actions.className="orders-actions";
      const detail=document.createElement("button");detail.type="button";detail.textContent="查看详情";const detailPanel=document.createElement("div");detailPanel.className="orders-detail";detailPanel.hidden=true;
      detail.addEventListener("click",()=>{detailPanel.hidden=!detailPanel.hidden;detail.textContent=detailPanel.hidden?"查看详情":"收起详情";});
      const timeline=document.createElement("ol");timeline.className="orders-timeline";
      const addTimeline=(label,stamp)=>{const li=document.createElement("li");li.append(serviceNode("b",{},label),serviceNode("small",{},stamp?new Date(stamp).toLocaleString():"时间暂不可用"));timeline.append(li);};
      addTimeline("已提交",order.createdAt);
      const validatedAt=order.validatedAt||order.validationAt||order.queuedAt;if(validatedAt)addTimeline("校验 / 排队",validatedAt);
      if(order.processingAt)addTimeline("处理中",order.processingAt);
      addTimeline(order.normalizedStatus,order.updatedAt||order.createdAt);
      detailPanel.append(timeline);
      const facts=document.createElement("div");facts.className="orders-facts";
      const fields=[["服务类型",orderTypeLabels[order.normalizedType]],["关联资源",orderResource(order)],["积分变动",order.pointsSpent!==undefined?String(order.pointsSpent)+" 积分":"—"],["容量扩展到期",order.capacityExpiresAt?new Date(order.capacityExpiresAt).toLocaleString():"—"],["处理说明",order.failureReason?"该申请暂未完成，请检查填写信息后重试。":String(order.summary||"暂无补充说明")]];
      fields.forEach(([k,v])=>facts.append(serviceNode("div",{},k+"："+String(v||"—"))));detailPanel.append(facts);
      actions.append(detail);
      if(["quoted","pending"].includes(String(order.status||"").toLowerCase())){const cancel=document.createElement("button");cancel.type="button";cancel.textContent="取消订单";cancel.addEventListener("click",()=>{pendingCancelOrder=order;$("#orderConfirmText").textContent="订单 "+String(order.id)+" 尚未进入处理阶段，确认取消？";const d=$("#orderConfirmDialog");if(d.showModal)d.showModal();else if(window.confirm("确认取消该订单？"))confirmCancelOrder();});actions.append(cancel);}
      if(["failed","expired","cancelled","rolled_back"].includes(String(order.status||"").toLowerCase())){const retry=document.createElement("button");retry.type="button";retry.textContent="重新处理";retry.addEventListener("click",()=>{if(order.normalizedType==="domain"&&order.domain){$("#domainInput").value=order.domain;$("#domainSearchForm").requestSubmit();showTab("home");toast("已带入域名，请重新查询报价");}else openService(({ssl:"ssl",site:"sites",sending:"sending",monitoring:"monitoring",email_quota:"mail",points:"points",storage:"storage",server:"servers"})[order.normalizedType]||"home");});actions.append(retry);}
      const go=document.createElement("button");go.type="button";go.textContent="去处理 / 配置";go.addEventListener("click",()=>{const key=({domain:"purchase",email_quota:"mail",points:"points",ssl:"ssl",site:"sites",sending:"sending",monitoring:"monitoring",storage:"storage",server:"servers"})[order.normalizedType];if(key)openService(key);else showTab("home");});actions.append(go);
      card.append(actions,detailPanel);list.append(card);
    });
    const more=$("#orderLoadMore");if(more)more.hidden=shown.length>=filtered.length;
    if(more)more.onclick=()=>{orderPage++;renderOrderList();};
  }
  async function confirmCancelOrder(){const order=pendingCancelOrder;if(!order)return;const yes=$("#orderConfirmYes");yes.disabled=true;try{await apiRequest("/api/v1/orders/"+encodeURIComponent(order.id)+"/cancel",{method:"POST",body:{}});$("#orderStatus").textContent="订单已取消。";pendingCancelOrder=null;$("#orderConfirmDialog").close();await loadOrders();toast("订单已取消");}catch(e){toast(e.message||"取消未完成");}finally{yes.disabled=false;}}
  $("#orderConfirmYes")?.addEventListener("click",confirmCancelOrder);
  $("#orderConfirmNo")?.addEventListener("click",()=>{$("#orderConfirmDialog").close();pendingCancelOrder=null;});
  $("#orderConfirmClose")?.addEventListener("click",()=>{$("#orderConfirmDialog").close();pendingCancelOrder=null;});
  $("#orderConfirmDialog")?.addEventListener("click",e=>{if(e.target===$("#orderConfirmDialog")){$("#orderConfirmDialog").close();pendingCancelOrder=null;}});
  $("#orderSearchInput")?.addEventListener("input",()=>{clearTimeout(orderSearchTimer);orderSearchTimer=setTimeout(()=>{orderPage=1;renderOrderList();},180);});
  ["#orderTypeFilter","#orderStatusFilter"].forEach(sel=>$(sel)?.addEventListener("change",()=>{orderPage=1;renderOrderList();}));

  $("#clearRecentSearches").addEventListener("click", () => {
    recentSearches.splice(0, recentSearches.length);
    renderRecentSearches();
  });
  renderRecentSearches();


  function invalidateCurrentSearch() {
    searchSequence += 1;
    currentSearch = null;
    $("#domainSearchResult").hidden = true;
    $("#addDomainToCart").disabled = true;
  }

  ["#domainInput", "#domainSuffix", "#domainYears"].forEach((selector) => {
    $(selector).addEventListener("input", invalidateCurrentSearch);
    $(selector).addEventListener("change", invalidateCurrentSearch);
  });

  function renderEmptyCommerceList(selector, title, description) {
    const list = $(selector);
    list.replaceChildren();
    const empty = document.createElement("div");
    empty.className = "empty-card";
    const icon = document.createElement("div");
    icon.className = "empty-icon";
    icon.textContent = "⌁";
    const heading = document.createElement("b");
    heading.textContent = title;
    const note = document.createElement("p");
    note.textContent = description;
    empty.append(icon, heading, note);
    list.append(empty);
  }

  function renderDomainAssets() {
    const list = $("#domainList");
    list.replaceChildren();
    $("#domainCount").textContent = `${serverDomains.length} 个域名`;
    if (serverDomains.length === 0) {
      renderEmptyCommerceList("#domainList", "暂无已同步域名", "登录后即可查看域名资产。");
      return;
    }

    serverDomains.forEach((item) => {
      const card = document.createElement("article");
      card.className = "commerce-card";
      const heading = document.createElement("div");
      heading.className = "commerce-card-heading";
      const domain = document.createElement("b");
      domain.textContent = item.domain;
      const state = document.createElement("span");
      state.className = "service-badge";
      const statusLabels={preconfigured_external:"域名资产",active:"正常",expired:"已到期",pending_dns:"解析待验证"};
      state.textContent = statusLabels[item.status] || String(item.status || "状态未知");
      heading.append(domain, state);
      const meta = document.createElement("p");
      meta.className = "commerce-card-summary";
      meta.textContent = item.expiresAt ? `到期时间：${String(item.expiresAt)}` : "到期信息暂不可用";
      const actions = document.createElement("div");
      actions.className = "commerce-card-actions";
      const recordsButton = document.createElement("button");
      recordsButton.type = "button";      recordsButton.className = "text-button";
      recordsButton.textContent = "管理解析";
      recordsButton.addEventListener("click", () => {
        $("#recordDomain").value = item.domain;
        updateRecordDomainHint();
        $("#recordStatus").textContent = item.managementMode ? "该域名的解析状态需在当前解析服务中完成验证；本页面不会显示未经确认的同步结果。" : "已选择域名；点击刷新以读取实际 DNS 记录。";
        showTab("records");
      });
      actions.append(recordsButton);
      const detail=document.createElement("details");const summary=document.createElement("summary");summary.textContent="域名详情";const info=document.createElement("p");info.textContent="域名："+item.domain+" · 状态："+String(item.status||"未知")+" · "+(item.ownershipVerified===false?"域名控制权待验证":"到期："+String(item.expiresAt||"暂无数据"));detail.append(summary,info);actions.append(detail);
      card.append(heading, meta, actions);
      list.append(card);
    });
  }

  async function loadDomains() {
    if (!apiBase) {
      serverDomains = [];
      renderDomainAssets();
      $("#domainCount").textContent = "服务暂不可用";
      return;
    }
    $("#domainCount").textContent = "正在同步…";
    try {
      const data = await apiRequest("/api/v1/domains");
      if (!Array.isArray(data.domains)) throw new Error("域名列表响应格式无效。");
      serverDomains = data.domains.map((item) => {
        const domain = normalizeDomain(String(item.domain || item.name || ""));
        if (!domain) throw new Error("域名列表包含无效域名。");
        return { ...item, domain };
      });
      renderDomainAssets();
      $("#homeDomainAssetCount").textContent=String(serverDomains.length);$("#homeDomainCount").textContent=String(serverDomains.length);
      $("#domainCount").textContent=serverDomains.length+" 个域名";
    } catch (error) {
      $("#domainCount").textContent = `同步失败：${error.message}`;
      renderEmptyCommerceList("#domainList", "域名列表暂不可用", "同步失败不会影响已有域名；稍后可重试。");
    }
  }

  async function loadOrders() {
    orderPage=1;renderOrderList();
    if (!apiBase) {
      $("#orderStatus").textContent = "服务暂不可用；仅显示本会话内的本地购买意向草稿。";
      return;
    }
    $("#orderStatus").textContent = "正在同步订单记录…";
    try {
      const data = await apiRequest("/api/v1/orders");
      if (!Array.isArray(data.orders)) throw new Error("订单列表响应格式无效。");
      serverOrders = data.orders;
      renderOrderList();
      $("#homeOrderAssetCount").textContent=serverOrders.length+" 笔订单";
      $("#orderStatus").textContent = "订单已更新。";
    } catch (error) {
      $("#orderStatus").textContent = "订单暂时无法加载，请稍后重试。";
      renderOrderList();
    }
  }

  const subdomainIntents = [];

  function renderSubdomainIntents() {
    const list = $("#subdomainIntentList");
    list.replaceChildren();
    if (subdomainIntents.length === 0) {
      renderEmptyCommerceList("#subdomainIntentList", "暂无领取预览", "可领取后缀加载后，可在此查看领取记录。");
      return;
    }
    subdomainIntents.forEach((intent) => {
      const card = document.createElement("article");
      card.className = "commerce-card";
      const heading = document.createElement("div");
      heading.className = "commerce-card-heading";
      const domain = document.createElement("b");
      domain.textContent = intent.domain;
      const status = document.createElement("span");
      status.className = "draft-badge";
      const serverClaim=Boolean(intent.claimId);
      const claimLabels={active:"已处理 · 已领取",pending_dns:"已提交 · DNS 待处理",queued:"处理中",failed:"需人工核验"};
      status.textContent = serverClaim ? (claimLabels[intent.status]||"领取记录 · "+String(intent.status||"处理中")) : "本地预览 · 未提交";
      heading.append(domain, status);
      const note = document.createElement("p");
      note.className = "commerce-card-summary";
      note.textContent = serverClaim ? "领取状态："+String(intent.status||"待核验")+"。页面展示不代表 DNS 已生效。" : "尚未提交领取申请。";
      const actions = document.createElement("div");
      actions.className = "commerce-card-actions";
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "text-button danger-text";
      remove.textContent = "移除预览";
      remove.setAttribute("aria-label", `移除领取预览 ${intent.domain}`);
      remove.addEventListener("click", () => {
        const index = subdomainIntents.findIndex((item) => item.domain === intent.domain);
        if (index < 0) return;
        subdomainIntents.splice(index, 1);
        renderSubdomainIntents();
      });
      actions.append(remove);
      card.append(heading, note, actions);
      list.append(card);
    });
  }

  async function loadSubdomainClaims() {
    if (!safeW || !safeW.initData) return;
    const data = await apiRequest("/api/v1/subdomains/claims");
    subdomainIntents.splice(0, subdomainIntents.length, ...(data.claims || []).map((claim) => ({
      domain: claim.domain, claimId: claim.id, status: claim.status,
    })));
    renderSubdomainIntents();
  }

  async function loadAdminPools() {
    const list=$("#adminPoolList"),status=$("#adminPoolStatus");if(!list||!status)return;
    status.textContent="正在读取基础池配置…";list.replaceChildren();
    try {
      const data=await apiRequest("/api/v1/admin/subdomains/pools");
      for(const pool of data.pools||[]){const row=document.createElement("label");row.className="commerce-status";const name=document.createElement("span");name.textContent=pool.suffix;const toggle=document.createElement("input");toggle.type="checkbox";toggle.checked=Boolean(pool.enabled);toggle.addEventListener("change",async()=>{toggle.disabled=true;try{const result=await apiRequest("/api/v1/admin/subdomains/pools",{method:"PUT",body:{pools:[{suffix:pool.suffix,enabled:toggle.checked}]}});const saved=(result.pools||[]).find(x=>x.suffix===pool.suffix);toggle.checked=Boolean(saved&&saved.enabled);status.textContent=pool.suffix+(toggle.checked?" 已启用":" 已停用");await loadSubdomainOptions();}catch(error){toggle.checked=!toggle.checked;status.textContent=error.message||"基础池设置失败";}finally{toggle.disabled=false;}});row.append(name,toggle);list.append(row);}
      status.textContent="基础池配置已从持久化存储读取；关闭后用户不能选择或领取。";
    }catch(error){status.textContent=error.message||"基础池配置暂不可用";}
  }
  $("#refreshAdminPools")?.addEventListener("click",loadAdminPools);

  async function loadSubdomainOptions() {
    const suffixSelect = $("#subdomainSuffix");
    const homeSuffixSelect = $("#homeSubdomainSuffix");
    const submitButton = $("#previewSubdomainClaim");
    [suffixSelect,homeSuffixSelect].filter(Boolean).forEach(select=>{select.replaceChildren(new Option("正在加载基础池…", ""));select.disabled=true;});
    submitButton.disabled = true;
    if (!apiBase) {
      [suffixSelect,homeSuffixSelect].filter(Boolean).forEach(select=>select.replaceChildren(new Option("基础池暂不可用", "")));
      $("#subdomainOptionsStatus").textContent = "服务暂未配置；没有可验证的领取基础池。";
      return;
    }
    $("#subdomainOptionsStatus").textContent = "正在加载可领取后缀…";
    try {
      const data = await apiRequest("/api/v1/subdomains/options");
      if (!Array.isArray(data.suffixes)) throw new Error("领取后缀响应格式无效。");
      const suffixes = data.suffixes.map((value) => {
        const normalized = normalizeDomain(String(value).replace(/^\./, ""));
        if (!normalized) throw new Error("领取后缀列表包含无效域名。");
        return `.${normalized}`;
      });
      [suffixSelect,homeSuffixSelect].filter(Boolean).forEach(select=>{select.replaceChildren(new Option("选择基础池", ""));suffixes.forEach(suffix=>select.add(new Option(suffix,suffix)));select.disabled=suffixes.length===0;});
      submitButton.disabled = suffixes.length === 0;
      $("#subdomainOptionsStatus").textContent = suffixes.length
        ? "选择后缀并提交后，系统会自动校验领取资格。"
        : "当前暂无可领取后缀。";
    } catch (error) {
      [suffixSelect,homeSuffixSelect].filter(Boolean).forEach(select=>select.replaceChildren(new Option("基础池暂不可用", "")));
      $("#subdomainOptionsStatus").textContent = `无法读取领取选项：${error.message}`;
      if($("#homeSubdomainStatus"))$("#homeSubdomainStatus").textContent="基础池暂不可用，请重试。";
    }
  }

  async function submitSubdomainClaim(prefix,suffix,statusElement,button) {
    if(!safeW||!safeW.initData){statusElement.textContent="请从小程序入口登录后提交领取。";return false;}
    button.disabled=true;const oldText=button.textContent;button.textContent="提交中…";statusElement.textContent="正在提交领取申请…";
    try {
      const token=await apiRequest("/api/v1/subdomains/token");
      const result=await apiRequest("/api/v1/subdomains/claims",{method:"POST",headers:{"Idempotency-Key":window.crypto.randomUUID()},body:{domain:prefix+suffix,claimToken:token.claimToken}});
      const claim=result.claim||result;
      subdomainIntents.unshift({domain:claim.domain||prefix+suffix,claimId:claim.id,status:claim.status});
      renderSubdomainIntents();
      statusElement.textContent=result.dnsPending?"已提交："+(claim.domain||prefix+suffix)+"；DNS 进入待处理队列。":"领取成功："+(claim.domain||prefix+suffix)+"。";
      await loadDomains().catch(()=>{});toast("领取申请已提交");return true;
    } catch(error) {statusElement.textContent=error.message||"领取未成功，请重试。";return false;}
    finally {button.textContent=oldText;button.disabled=false;}
  }
  let homeSubdomainCheckTimer=null,homeSubdomainCheckSequence=0;
  async function checkHomeSubdomain() {
    const prefix=$("#homeSubdomainPrefix").value.trim().toLowerCase(),suffix=$("#homeSubdomainSuffix").value,button=$("#homeSubdomainClaim"),status=$("#homeSubdomainStatus"),seq=++homeSubdomainCheckSequence;
    button.disabled=true;
    if(!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(prefix)||!suffix){status.textContent="请选择基础池并输入 1–63 位合法前缀。";return;}
    status.textContent="正在查询前缀占用状态…";
    try {const data=await apiRequest("/api/v1/subdomains/check?prefix="+encodeURIComponent(prefix)+"&suffix="+encodeURIComponent(suffix));if(seq!==homeSubdomainCheckSequence)return;status.textContent=data.reason+(data.domain?"："+data.domain:"");button.disabled=!data.available;}
    catch(error){if(seq!==homeSubdomainCheckSequence)return;status.textContent=error.message||"暂时无法校验，请重试。";button.disabled=true;}
  }
  ["#homeSubdomainPrefix"].forEach(sel=>$(sel).addEventListener("input",()=>{clearTimeout(homeSubdomainCheckTimer);homeSubdomainCheckTimer=setTimeout(checkHomeSubdomain,220);}));
  $("#homeSubdomainSuffix").addEventListener("change",checkHomeSubdomain);
  $("#homeSubdomainClaim").addEventListener("click",async()=>{const ok=await submitSubdomainClaim($("#homeSubdomainPrefix").value.trim().toLowerCase(),$("#homeSubdomainSuffix").value,$("#homeSubdomainStatus"),$("#homeSubdomainClaim"));if(ok){$("#homeSubdomainPrefix").value="";$("#homeSubdomainClaim").disabled=true;}});
  loadSubdomainOptions();

  $("#refreshDomains").addEventListener("click", loadDomains);
  $("#refreshOrders").addEventListener("click", loadOrders);
  const domainAssetSearch=document.createElement("input");domainAssetSearch.type="search";domainAssetSearch.placeholder="搜索我的域名";domainAssetSearch.setAttribute("aria-label","搜索我的域名");
  const domainAssetFilter=document.createElement("select");domainAssetFilter.setAttribute("aria-label","筛选域名状态");
  domainAssetFilter.innerHTML='<option value="">全部状态</option><option value="active">正常</option><option value="expired">到期</option><option value="pending">处理中</option>';
  const domainFilterRow=document.createElement("div");domainFilterRow.className="record-toolbar";domainFilterRow.append(domainAssetSearch,domainAssetFilter);
  $("#domainList").before(domainFilterRow);
  const applyDomainAssetFilter=()=>{document.querySelectorAll("#domainList .commerce-card").forEach(card=>{const t=card.textContent.toLowerCase();card.hidden=Boolean((domainAssetSearch.value&&!t.includes(domainAssetSearch.value.toLowerCase()))||(domainAssetFilter.value&&!t.toLowerCase().includes(domainAssetFilter.value)));});};
  domainAssetSearch.addEventListener("input",applyDomainAssetFilter);domainAssetFilter.addEventListener("change",applyDomainAssetFilter);
  $("#openSubdomainDialog").addEventListener("click", () => openService("subdomains"));
  $("#openDedicatedSubdomainPage")?.addEventListener("click", () => openService("subdomains"));
  $("#closeSubdomainDialog").addEventListener("click", () => $("#subdomainDialog").close());
  $("#cancelSubdomain").addEventListener("click", () => $("#subdomainDialog").close());
  $("#subdomainPrefix").addEventListener("input", () => {
    const prefix=$("#subdomainPrefix").value.trim().toLowerCase(),suffix=$("#subdomainSuffix").value;
    const valid=/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(prefix);
    $("#subdomainPrefix").setCustomValidity(valid?"":"前缀需为 1–63 位字母、数字或连字符。");
    $("#subdomainOptionsStatus").textContent=valid&&suffix?"预览："+prefix+suffix+"；提交后将自动校验。":"输入有效前缀以预览完整域名。";
  });
  $("#subdomainSuffix").addEventListener("change",()=>$("#subdomainPrefix").dispatchEvent(new Event("input")));
  const claimSearch=document.createElement("input");claimSearch.type="search";claimSearch.placeholder="搜索领取域名或状态";claimSearch.setAttribute("aria-label","搜索领取记录");$("#subdomainIntentList").before(claimSearch);
  claimSearch.addEventListener("input",()=>document.querySelectorAll("#subdomainIntentList .commerce-card").forEach(card=>card.hidden=!card.textContent.toLowerCase().includes(claimSearch.value.toLowerCase())));
  $("#subdomainForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const prefix=$("#subdomainPrefix").value.trim().toLowerCase(),suffix=$("#subdomainSuffix").value,button=$("#previewSubdomainClaim");
    if(!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(prefix)){ $("#subdomainPrefix").setCustomValidity("前缀需为 1–63 位字母、数字或连字符。");$("#subdomainPrefix").reportValidity();return; }
    $("#subdomainPrefix").setCustomValidity("");
    if(!suffix||$("#subdomainSuffix").disabled){$("#subdomainOptionsStatus").textContent="请选择当前开放的基础池。";return;}
    const ok=await submitSubdomainClaim(prefix,suffix,$("#subdomainClaimStatus"),button);
    if(ok)$("#subdomainDialog").close();
  });

  const suffixGroups={popular:".com .net .org .cn .com.cn .net.cn .org.cn .top .xyz .vip .club .shop .site .online .tech .store .app .dev .io .ai .co .me .cc .tv .info .biz .pro .ltd .link .work .art .fun .live .cloud .host .space .website .today .life .world .email .news .blog .icu .ink .win",region:".cn .com.cn .hk .tw .us .uk .co.uk .jp .kr .sg .de .fr .ru .au .ca .cc .tv .me .io .ai",idn:".中国 .公司 .网络 .中文网 .商城 .在线 .网址 .我爱你 .集团 .世界 .网站 .信息 .移动 .商店 .娱乐 .游戏 .网店 .商标 .招聘 .点评 .餐厅 .公益 .政务 .机构 .香港 .台湾 .澳門"};
  document.querySelectorAll("[data-suffix-group]").forEach(btn=>btn.addEventListener("click",()=>{document.querySelectorAll("[data-suffix-group]").forEach(x=>x.classList.toggle("active",x===btn));const opts=$("#suffixOptions");opts.replaceChildren(...suffixGroups[btn.dataset.suffixGroup].split(" ").map(s=>new Option(s,s)));}));
  let formalSearchTimer=null;
  $("#domainInput").addEventListener("input",()=>{if(formalSearchTimer)clearTimeout(formalSearchTimer);const value=$("#domainInput").value.trim();if(value.length<2)return;formalSearchTimer=window.setTimeout(()=>$("#domainSearchForm").requestSubmit(),650);});
  $("#domainSuffix").addEventListener("change",()=>{if($("#domainInput").value.trim().length>=2)$("#domainSearchForm").requestSubmit();});
  $("#domainSearchForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = $("#domainInput").value.trim().replace(/\s/g, "");
    if (!name) {
      invalidateCurrentSearch();
      $("#searchMessage").textContent = "请输入想查询的域名名称。";
      $("#domainInput").focus();
      return;
    }
    const suffixRaw=String($("#domainSuffix").value||".com").trim(); const suffix=suffixRaw.startsWith(".")?suffixRaw:"."+suffixRaw; const candidate=name.includes(".")?name:name+suffix;
    if(name.includes(".")){const found=[...$("#suffixOptions").options].map(x=>x.value).sort((x,y)=>y.length-x.length).find(x=>name.toLowerCase().endsWith(x.toLowerCase()));if(found)$("#domainSuffix").value=found;}
    const displayDomain=candidate;
    const domain = normalizeDomain(candidate);
    if (!domain) {
      invalidateCurrentSearch();
      $("#searchMessage").textContent = "请输入有效域名，例如 晴天.中国 或 example.com。";
      $("#domainInput").focus();
      return;
    }
    const sequence = ++searchSequence;
    const years = Number($("#domainYears").value);
    currentSearch = { domain, years, available: null };
    rememberRecentSearch(displayDomain);
    $("#domainSearchResult").hidden = false;
    $("#searchResultDomain").textContent = displayDomain;
    $("#addDomainToCart").disabled = true;
    $("#searchResultStatus").textContent = apiBase
      ? "正在通过业务服务查询可用性和价格……"
      : "暂时无法查询，请稍后重试。";
    $("#searchMessage").textContent = apiBase
      ? "正在查询线上域名服务。"
      : `已检查格式：${domain}。未查询线上可用性，也未获取价格。`;

    if (!apiBase) {
      $("#addDomainToCart").disabled = true;
      return;
    }

    try {
      $("#addDomainToCart").textContent="加入待购清单";
      const localSearch=await apiRequest("/api/v1/subdomains/search?q="+encodeURIComponent(name));
      const localItems=Array.isArray(localSearch.items)?localSearch.items:[];
      const exactLocal=localItems.find(item=>String(item.domain||"").toLowerCase()===domain);
      if(exactLocal || (localItems.length && !name.includes("."))){
        if(sequence!==searchSequence)return;
        const matches=exactLocal?[exactLocal]:localItems;
        const picker=document.createElement("select");picker.id="internalDomainMatch";picker.setAttribute("aria-label","选择匹配的内部二级域名");
        for(const item of matches)picker.add(new Option(item.domain,item.domain));
        const resultBox=$("#domainSearchResult"), oldPicker=$("#internalDomainMatch");if(oldPicker)oldPicker.remove();
        $("#searchResultDomain").textContent=matches[0].domain;
        resultBox.insertBefore(picker,$("#searchResultStatus"));
        const selected=()=>matches.find(x=>x.domain===picker.value)||matches[0];
        currentSearch={domain:selected().domain,years,available:false,internal:true};
        picker.addEventListener("change",()=>{currentSearch.domain=picker.value;$("#searchResultDomain").textContent=picker.value;});
        $("#searchResultStatus").textContent="找到 "+matches.length+" 个匹配域名。";
        $("#searchMessage").textContent="选择域名后可查看详情和管理。";
        $("#addDomainToCart").textContent="查看我的域名";
        $("#addDomainToCart").disabled=false;return;
      }
      const result = await apiRequest("/api/v1/domains/availability", {
        method: "POST",
        body: { domain, years },
      });
      if (sequence !== searchSequence) return;
      if (typeof result.available !== "boolean") {
        throw new Error("可用性查询响应缺少有效的 available 状态。");
      }
      currentSearch.available = result.available;
      if (result.available) {
        let quote = Array.isArray(result.pricing) ? result.pricing.find((item) => item.operation === "register") : null;
        let price = quote ? ` 参考报价：${String(quote.currency || "")} ${String(quote.price)}。` : "";
        try {
          const priced=await apiRequest("/api/v1/orders/quote",{method:"POST",body:{domain,years}});
          if(sequence!==searchSequence)return;
          currentSearch.quoteId=priced.quoteId;
          currentSearch.price=priced.price;
          currentSearch.currency=priced.currency;
          price=` 报价：${String(priced.currency||"")} ${String(priced.price)}。`;
        } catch (quoteError) { price=" 报价暂不可用："+(quoteError.message||"请稍后重试")+"。"; }
        $("#searchResultStatus").textContent = `域名可注册。${price}`;
        $("#searchMessage").textContent = "可用性查询完成，加入清单仍不会购买域名。";
        $("#addDomainToCart").disabled = !currentSearch.quoteId;
      } else {
        $("#searchResultStatus").textContent = "该域名当前不可注册。";
        $("#searchMessage").textContent = "域名不可注册，请尝试其他名称或后缀。";
        $("#addDomainToCart").disabled = true;
      }
    } catch (error) {
      if (sequence !== searchSequence) return;
      currentSearch.available = null;
      $("#searchResultStatus").textContent = "查询服务暂不可用，请稍后重试。";
      $("#searchMessage").textContent = "暂时无法确认域名状态，请稍后重试。";
      $("#addDomainToCart").disabled = true;
    }
  });

  $("#addDomainToCart").addEventListener("click", () => {
    if(currentSearch&&currentSearch.internalClaimable){showTab("domains");$("#openSubdomainDialog").click();return;}
    if(currentSearch&&currentSearch.internal){showTab("domains");if(typeof domainAssetSearch!=="undefined"){domainAssetSearch.value=currentSearch.domain;domainAssetSearch.dispatchEvent(new Event("input"));}return;}
    if (!currentSearch || currentSearch.available !== true || !currentSearch.quoteId) return;
    if (purchaseCart.some((item) => item.domain === currentSearch.domain)) {
      $("#cartStatus").textContent = `${currentSearch.domain} 已在待购清单中。`;
      return;
    }
    purchaseCart.push({
      domain: currentSearch.domain,
      years: currentSearch.years,
      availability: "已查询可用性与报价", quoteId: currentSearch.quoteId, price: currentSearch.price, currency: currentSearch.currency,
    });
    renderPurchaseCart();
    $("#cartStatus").textContent = "已加入待购清单。";
  });

  $("#createOrderDraft").addEventListener("click",async()=>{
    if(!purchaseCart.length)return;
    const button=$("#createOrderDraft"),old=button.textContent;
    button.disabled=true;button.textContent="提交中…";
    try{
      for(const item of [...purchaseCart]){
        const quote=await apiRequest("/api/v1/orders/quote",{method:"POST",body:{domain:item.domain,years:item.years}});
        await apiRequest("/api/v1/orders",{method:"POST",headers:{"Idempotency-Key":crypto.randomUUID()},body:{domain:item.domain,years:item.years,quoteId:quote.quoteId}});
      }
      purchaseCart.splice(0,purchaseCart.length);renderPurchaseCart();await loadOrders();
      $("#cartStatus").textContent="购买申请已创建，请在我的订单查看状态。";toast("申请已提交");
    }catch(error){$("#cartStatus").textContent=error.message||"提交失败，请稍后重试。";}
    finally{button.disabled=purchaseCart.length===0;button.textContent=old;}
  });
  renderPurchaseCart();

  renderPurchaseCart();
  renderOrderList();

  const recordDomainInput = $("#recordDomain");
  let recordDrafts = [];
  const recordList = $("#recordList");
  const recordSearch = $("#recordSearch");
  const recordTypeFilter = $("#recordTypeFilter");
  const recordForm = $("#recordDraftForm");
  function renderRecordDrafts() {
    const domain = normalizeDomain(recordDomainInput.value);
    const domainDrafts = domain
      ? recordDrafts.filter((record) => record.domain === domain)
      : recordDrafts;
    const query = recordSearch.value.trim().toLowerCase();
    const type = recordTypeFilter.value;
    const drafts = domainDrafts.filter((record) => {
      const matchesType = type === "all" || record.type === type;
      const name = record.host === "@" ? record.domain : `${record.host}.${record.domain}`;
      const matchesQuery = !query || `${name} ${record.value}`.toLowerCase().includes(query);
      return matchesType && matchesQuery;
    });
    $("#recordDomainLabel").textContent = domain || "全部域名";
    $("#recordCount").textContent = String(domainDrafts.length);
    recordList.replaceChildren();

    if (drafts.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-card";
      const icon = document.createElement("div");
      icon.className = "empty-icon";
      icon.textContent = "⌘";
      const title = document.createElement("b");
      const hasFilters = Boolean(query) || type !== "all";
      title.textContent = hasFilters
        ? "没有匹配的解析记录"
        : domain
          ? "还没有本地草稿"
          : "先输入域名";
      const description = document.createElement("p");
      description.textContent = hasFilters
        ? "试试其他关键词或记录类型。"
        : domain
          ? "点击“新增本地草稿”整理一条待配置记录。"
          : "输入域名后，可以创建仅供本页预览的 DNS 记录草稿。";
      empty.append(icon, title, description);
      recordList.append(empty);
      return;
    }

    drafts.forEach((record) => {
      const card = document.createElement("article");
      card.className = "record-card";
      const heading = document.createElement("div");
      heading.className = "record-card-heading";
      const name = document.createElement("b");
      name.textContent = `${record.host === "@" ? record.domain : `${record.host}.${record.domain}`} · ${record.type}`;
      const badge = document.createElement("span");
      badge.className = "draft-badge";
      badge.textContent = record.serverRecord ? "已同步" : "本地草稿 · 未同步";
      heading.append(name, badge);

      const value = document.createElement("div");
      value.className = "record-card-value";
      value.textContent = record.value;
      const meta = document.createElement("div");
      meta.className = "record-card-meta";
      const ttl = document.createElement("span");
      ttl.textContent = `TTL ${record.ttl} 秒${record.priority !== null ? ` · 优先级 ${record.priority}` : ""}`;
      const actions = document.createElement("div");
      actions.className = "record-card-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "编辑";
      edit.setAttribute("aria-label", `编辑 ${name.textContent}`);
      edit.addEventListener("click", () => openRecordDraftDialog(record));
      const duplicate = document.createElement("button");
      duplicate.type = "button";
      duplicate.textContent = "复制";
      duplicate.setAttribute("aria-label", `复制 ${name.textContent}`);
      duplicate.addEventListener("click", () => {
        recordDrafts.unshift({ ...record, id: `${Date.now()}-${Math.random()}` });
        renderRecordDrafts();
        $("#recordStatus").textContent = "已复制到当前页面的本地草稿，尚未提交到 解析服务。";
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "移除";
      remove.setAttribute("aria-label", `移除 ${name.textContent}`);
      remove.addEventListener("click", async () => {
        try {
          if (record.serverRecord) {
            await apiRequest("/api/v1/domains/" + encodeURIComponent(record.domain) + "/dns-records/" + encodeURIComponent(record.id), { method: "DELETE" });
          }
          const index = recordDrafts.findIndex((item) => item.id === record.id);
          if (index >= 0) recordDrafts.splice(index, 1);
          renderRecordDrafts();
          $("#recordStatus").textContent = record.serverRecord ? "解析记录已删除。" : "本地草稿已移除。";
        } catch (error) { $("#recordStatus").textContent = error.message || "删除失败。"; }
      });
      actions.append(edit, duplicate, remove);
      meta.append(ttl, actions);
      const domainLabel = document.createElement("p");
      domainLabel.className = "record-card-domain";
      domainLabel.textContent = "仅在当前页面暂存，不会提交至 解析服务。";
      card.append(heading, domainLabel, value, meta);
      recordList.append(card);
    });
  }

  function updateRecordDomainHint() {
    const entered = recordDomainInput.value.trim();
    const domain = normalizeDomain(entered);
    $("#recordDomainHint").textContent = domain
      ? `当前草稿域名：${domain}。所有草稿只在当前页面暂存。`
      : entered
        ? "域名格式不正确，请输入完整域名，例如 example.com。"
        : "输入域名后，可在此页面整理未同步的解析草稿。";
    renderRecordDrafts();
  }

  recordDomainInput.addEventListener("input", updateRecordDomainHint);
  recordDomainInput.addEventListener("change", updateRecordDomainHint);

  function openRecordDraftDialog(record = null) {
    const domain = record ? record.domain : normalizeDomain(recordDomainInput.value);
    if (!domain) {
      $("#recordDomainHint").textContent = "请先输入有效域名，例如 example.com。";
      recordDomainInput.focus();
      return;
    }
    $("#draftDomain").value = domain;
    $("#draftType").value = record ? record.type : "A";
    $("#draftHost").value = record ? record.host : "@";
    $("#draftValue").value = record ? record.value : "";
    $("#draftTtl").value = String(record ? record.ttl : 300);
    $("#draftPriority").value = String(record && record.priority !== null ? record.priority : 10);
    $("#draftPriorityField").hidden = !record || record.type !== "MX";
    $("#draftPriority").required = Boolean(record && record.type === "MX");
    $("#recordDialogTitle").textContent = record ? "编辑解析草稿" : "新增解析草稿";
    $("#saveRecordDraft").textContent = record ? "保存修改" : "保存本地草稿";
    if (record) {
      recordForm.dataset.editingId = record.id;
    } else {
      delete recordForm.dataset.editingId;
    }
    $("#recordDialog").showModal();
    $("#draftHost").focus();
  }

  $("#addRecord").addEventListener("click", () => openRecordDraftDialog());
  $("#closeRecordDialog").addEventListener("click", () => $("#recordDialog").close());
  $("#cancelRecordDraft").addEventListener("click", () => $("#recordDialog").close());
  $("#recordDialog").addEventListener("close", () => {
    delete recordForm.dataset.editingId;
    $("#recordDraftForm").reset();
    $("#recordDialogTitle").textContent = "新增解析草稿";
    $("#saveRecordDraft").textContent = "保存本地草稿";
    $("#draftPriorityField").hidden = true;
    $("#draftPriority").required = false;
  });
  $("#draftType").addEventListener("change", (event) => {
    const isMx = event.target.value === "MX";
    $("#draftPriorityField").hidden = !isMx;
    $("#draftPriority").required = isMx;
    $("#draftValue").setCustomValidity("");
  });
  $("#draftHost").addEventListener("input", () => $("#draftHost").setCustomValidity(""));
  $("#draftValue").addEventListener("input", () => $("#draftValue").setCustomValidity(""));

  $("#recordDraftForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const type = $("#draftType").value;
    const domain = normalizeDomain($("#draftDomain").value);
    const host = $("#draftHost").value.trim();
    const value = $("#draftValue").value.trim();
    const hostLabels = host.split(".");
    const validHost = host === "@" || (
      host.length <= 253 &&
      hostLabels.every((label) => label.length > 0 && label.length <= 63 && /^[a-z0-9_-]+$/i.test(label))
    );

    if (!validHost) {
      $("#draftHost").setCustomValidity("主机记录只能包含字母、数字、连字符或下划线。");
      $("#draftHost").reportValidity();
      return;
    }
    $("#draftHost").setCustomValidity("");

    let validValue = Boolean(value);
    let valueError = "请填写记录值。";
    if (type === "A") {
      validValue = value.split(".").length === 4 && value.split(".").every((part) => {
        const number = Number(part);
        return /^\d{1,3}$/.test(part) && number >= 0 && number <= 255;
      });
      valueError = "A 记录需要有效的 IPv4 地址。";
    } else if (type === "AAAA") {
      try {
        new URL(`http://[${value}]/`);
        validValue = value.includes(":");
      } catch {
        validValue = false;
      }
      valueError = "AAAA 记录需要有效的 IPv6 地址。";
    } else if (type === "CNAME" || type === "MX") {
      validValue = Boolean(normalizeDomain(value));
      valueError = `${type} 记录需要有效的目标域名。`;
    }

    if (!validValue) {
      $("#draftValue").setCustomValidity(valueError);
      $("#draftValue").reportValidity();
      return;
    }
    $("#draftValue").setCustomValidity("");

    const record = {
      domain,
      type,
      host,
      value,
      ttl: Number($("#draftTtl").value),
      priority: type === "MX" ? Number($("#draftPriority").value) : null,
    };
    const editingId = recordForm.dataset.editingId;
    if (editingId) {
      const index = recordDrafts.findIndex((item) => item.id === editingId);
      if (index < 0) {
        $("#recordStatus").textContent = "未找到要编辑的本地草稿，未保存修改。";
        $("#recordDialog").close();
        return;
      }
      recordDrafts[index] = { ...record, id: editingId };
    } else {
      recordDrafts.unshift({ ...record, id: `${Date.now()}-${Math.random()}` });
    }
    const recordsForDomain = recordDrafts.filter((item) => item.domain === domain).map((item) => ({
      type: item.type, name: item.host, address: item.value, ttl: item.ttl,
    }));
    try {
      const result = await apiRequest("/api/v1/domains/" + encodeURIComponent(domain) + "/dns-records", {
        method: "PUT", body: { items: recordsForDomain },
      });
      recordDrafts = recordDrafts.map((item) => item.domain === domain ? { ...item, id: item.host + "|" + item.type + "|" + item.value, serverRecord: true } : item);
      $("#recordStatus").textContent = result.dryRun ? "记录已保存，等待处理。" : "记录已提交，正在更新。";
      toast("DNS 解析已保存");
    } catch (error) {
      $("#recordStatus").textContent = "本地草稿已保存，但线上提交失败：" + (error.message || "未知错误");
      toast("解析暂存成功，线上写入未完成");
    }
    renderRecordDrafts();
    $("#recordDialog").close();
  });

  recordSearch.addEventListener("input", renderRecordDrafts);
  recordTypeFilter.addEventListener("change", renderRecordDrafts);

  $("#refreshRecords").addEventListener("click", async () => {
    const domain = normalizeDomain(recordDomainInput.value);
    if (!domain) {
      $("#recordDomainHint").textContent = "请先输入有效域名，例如 example.com。";
      recordDomainInput.focus(); return;
    }
    try {
      const data = await apiRequest("/api/v1/domains/" + encodeURIComponent(domain) + "/dns-records");
      recordDrafts = recordDrafts.filter((r) => r.domain !== domain);
      for (const item of data.items || []) {
        const host = item.name || "@";
        const value = item.address || item.text || "";
        recordDrafts.push({
          id: item.id || host + "|" + item.type + "|" + value, domain, type: item.type,
          host, value, ttl: Number(item.ttl || 300), priority: item.priority ?? null, serverRecord: true,
        });
      }
      renderRecordDrafts();
      $("#recordStatus").textContent = "已读取 " + domain + " 的 " + (data.items || []).length + " 条记录。";
      toast("线上解析记录已同步");
    } catch (error) { $("#recordStatus").textContent = error.message || "线上解析读取失败。"; }
  });

  $("#clearRecordDrafts").addEventListener("click", () => {
    const domain = normalizeDomain(recordDomainInput.value);
    if (!domain) {
      $("#recordDomainHint").textContent = "请先输入有效域名，例如 example.com。";
      recordDomainInput.focus();
      return;
    }
    const count = recordDrafts.filter((record) => record.domain === domain).length;
    if (count === 0) {
      $("#recordStatus").textContent = `没有可清空的 ${domain} 本地草稿。`;
      return;
    }
    if (!window.confirm(`确定移除 ${domain} 的 ${count} 条本地草稿吗？线上 DNS 记录不会受影响。`)) return;
    for (let index = recordDrafts.length - 1; index >= 0; index -= 1) {
      if (recordDrafts[index].domain === domain) recordDrafts.splice(index, 1);
    }
    renderRecordDrafts();
    $("#recordStatus").textContent = `${domain} 的本地草稿已清空，线上 DNS 记录未受影响。`;
  });

  $("#exportRecordDrafts").addEventListener("click", () => {
    const domain = normalizeDomain(recordDomainInput.value);
    if (!domain) {
      $("#recordDomainHint").textContent = "请先输入有效域名，例如 example.com。";
      recordDomainInput.focus();
      return;
    }
    const drafts = recordDrafts.filter((record) => record.domain === domain);
    if (drafts.length === 0) {
      $("#recordStatus").textContent = `没有可导出的 ${domain} 本地草稿。`;
      return;
    }
    const csvValue = (value) => {
      const text = String(value);
      const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
      return `"${safeText.replace(/"/g, '""')}"`;
    };
    const rows = [
      ["Domain", "Host", "Type", "Value", "TTL", "Priority"],
      ...drafts.map((record) => [
        record.domain,
        record.host,
        record.type,
        record.value,
        record.ttl,
        record.priority === null ? "" : record.priority,
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(csvValue).join(",")).join("\r\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${domain}-dns-drafts.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    $("#recordStatus").textContent = `已导出 ${drafts.length} 条 ${domain} 本地草稿；文件不包含线上 DNS 数据。`;
  });

  renderRecordDrafts();

  renderSubdomainIntents();
  if (initialPage === "domains") loadDomains();
  if (initialPage === "orders") loadOrders();
  if (initialPage === "home") { loadDomains(); loadOrders(); }

  // Live service panels: all submissions are persisted server-side and unsupported
  // provider actions are explicitly routed to the internal fulfillment queue.
  function servicePanel(pageId, id, heading, description) {
    const page=document.getElementById(pageId); if(!page || document.getElementById(id)) return document.getElementById(id);
    const section=document.createElement("section"); section.className="commerce-section"; section.id=id;
    const h=document.createElement("h3"); h.textContent=heading;
    const p=document.createElement("p"); p.className="commerce-card-summary"; p.textContent=description;
    section.append(h,p); page.append(section); return section;
  }
  const domainOps=servicePanel("page-domains","domainOpsPanel","我的域名","搜索并筛选当前账号名下的域名资产。");
  if(domainOps){
    const domainSearch=document.createElement("input");domainSearch.type="search";domainSearch.placeholder="搜索我的域名";domainSearch.setAttribute("aria-label","搜索我的域名");
    const domainStatus=document.createElement("select");domainStatus.innerHTML='<option value="">全部状态</option><option value="active">正常</option><option value="expired">已到期</option><option value="pending">处理中</option>';
    const filterDomains=()=>{document.querySelectorAll("#domainList .commerce-card").forEach(card=>{const t=card.textContent.toLowerCase();card.hidden=Boolean((domainSearch.value&&!t.includes(domainSearch.value.toLowerCase()))||(domainStatus.value&&!t.includes(domainStatus.value)));});};
    domainSearch.addEventListener("input",filterDomains);domainStatus.addEventListener("change",filterDomains);domainOps.append(domainSearch,domainStatus);
  }
  const recordTools=servicePanel("page-records","recordToolsPanel","解析模板与批量工具","使用模板或批量编辑解析记录，并在提交后查看状态。");
  if(recordTools){
    const template=document.createElement("select");template.innerHTML='<option value="">选择解析模板</option><option value="web">网站 A + www CNAME</option><option value="mail">邮件 MX + SPF</option><option value="srv">SRV 示例</option>';
    const bulk=document.createElement("textarea");bulk.rows=4;bulk.placeholder="批量记录，每行：类型,主机,记录值,TTL,优先级";
    const apply=document.createElement("button");apply.type="button";apply.textContent="应用模板";
    const submit=document.createElement("button");submit.type="button";submit.textContent="提交批量解析";
    const output=document.createElement("output");
    template.addEventListener("change",()=>{const d=normalizeDomain(recordDomainInput.value);if(!d){output.textContent="请先填写解析域名。";return;}const rows={web:['A,@,192.0.2.10,300,','CNAME,www,'+d+',300,'],mail:['MX,@,mail.'+d+',3600,10','TXT,@,"v=spf1 mx -all",3600,'],srv:['_service._tcp,SRV,0 5 5060 sip.'+d+',3600,']};bulk.value=(rows[template.value]||[]).join('\n');});
    apply.addEventListener("click",()=>{const lines=bulk.value.split(/\r?\n/).filter(Boolean);if(!lines.length){output.textContent="请先选择模板或填写批量记录。";return;}output.textContent='已载入 '+lines.length+' 行；点击提交批量解析进行校验。';});
    submit.addEventListener("click",async()=>{const domain=normalizeDomain(recordDomainInput.value);if(!domain){output.textContent="请先填写有效域名。";return;}const items=[];for(const line of bulk.value.split(/\r?\n/).filter(Boolean)){const parts=line.split(',');let [type,name,address,ttl,priority]=parts;if(type==="_service._tcp"){[name,type,address,ttl]=parts;}type=String(type||"").trim().toUpperCase();items.push({type,name:String(name||"").trim(),address:String(address||"").replace(/^"|"$/g,""),ttl:Number(ttl||300),priority:priority===""||priority===undefined?undefined:Number(priority)});}try{const result=await apiRequest('/api/v1/domains/'+encodeURIComponent(domain)+'/dns-records',{method:"PUT",body:{items}});output.textContent=result.dryRun?"记录已保存，等待处理。":result.applied?"批量记录已提交。":"请求已提交，请刷新查看状态。";}catch(err){output.textContent=err.message||"批量提交失败。";}});
    recordTools.append(template,bulk,apply,submit,output);
  }
  const homeTools=null;

  document.getElementById("homePurchaseShortcut")?.addEventListener("click",()=>{renderPage("home");document.getElementById("domainInput")?.focus();document.querySelector(".search-panel")?.scrollIntoView({behavior:"smooth",block:"center"});});
  const transferButton=document.getElementById("openTransferForm");
  if(transferButton)transferButton.addEventListener("click",()=>openService("transfer"));
  if (initialPage === "me") { /* panels are initialized above */ }
  browserSessionPromise.then(session => {
    if (!session?.authenticated) return;
    const miniAppSession = Boolean(safeW?.initData && session.miniApp);
    if (miniAppSession) {
      document.body.classList.add("browser-authenticated");
    } else if (!activateBrowserUser(session.user)) {
      setBrowserAuthStatus("登录状态暂不可确认，请重新登录。", "error");
      return;
    }
    document.querySelectorAll(".app-head, main, .tabbar").forEach(element => element.removeAttribute("hidden"));
    loadAccountBalance();
    loadBenefits();
    loadMyAssets();
    loadEmailBinding();
    runMembershipCheck();
    if (initialPage === "domains" || initialPage === "home") loadDomains();
    if (initialPage === "orders" || initialPage === "home") loadOrders();
    $("#refreshHomeNotices")?.click();
  }).catch(() => {
    setBrowserAuthStatus("登录入口暂时无法初始化，请刷新重试。", "error");
  });
  // SafeW identity and group membership are verified together at initial launch.
})();
