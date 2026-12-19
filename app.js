(() => {
  const $ = (selector) => document.querySelector(selector);
  const pages = ["home", "domains", "orders", "records", "me"];
  const toast = (message) => {
    const element = $("#toast");
    element.textContent = message;
    element.classList.add("show");
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => element.classList.remove("show"), 2400);
  };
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

  async function apiRequest(path, options = {}) {
    const headers = { Accept: "application/json" };
    if (options.body !== undefined) headers["Content-Type"] = "application/json";
    if (safeW && safeW.initData) headers["X-SafeW-Init-Data"] = safeW.initData;
    const response = await fetch(`${apiBase}${path}`, {
      ...options,
      headers: { ...headers, ...options.headers },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const responseText = await response.text();
    let data = {};
    if (responseText) {
      try {
        data = JSON.parse(responseText);
      } catch {
        throw new Error("服务端返回了无法识别的响应。");
      }
    }
    if (!response.ok) throw new Error(data.message || "服务暂时不可用，请稍后重试。");
    return data;
  }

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
    $("#homeMiniappState").textContent = safeW && safeW.initData ? "等待服务端身份确认" : "未登录";
    if (safeUser.photo_url || safeUser.photoUrl) {
      $("#homeUserAvatar").src = safeUser.photo_url || safeUser.photoUrl;
      $("#profileAvatar").src = safeUser.photo_url || safeUser.photoUrl;
    }
    $("#accountSecurityText").textContent = "聊天资料仅用于页面展示；账户权限与可执行操作均由服务端验证。";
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
    const states = Object.fromEntries((membership && membership.groups || []).map((item) => [item.key, item]));
    const love = states.loveso;
    const qt = states.qingtian;
    const admin=Boolean(membership&&membership.adminWhitelist);
    const loveText = admin ? "管理员豁免" : love ? (love.joined ? "已加入 ✓" : "未加入") : "未核验";
    const qtText = admin ? "管理员豁免" : qt ? (qt.joined ? "已加入 ✓" : "未加入") : "未核验";
    ["#memberLoveSoState", "#overlayMemberLoveSoState"].forEach((selector) => { $(selector).textContent = loveText; $(selector).className = admin || love && love.joined ? "member-ok" : "member-no"; });
    ["#memberQingtianState", "#overlayMemberQingtianState"].forEach((selector) => { $(selector).textContent = qtText; $(selector).className = admin || qt && qt.joined ? "member-ok" : "member-no"; });
    const ready = Boolean(membership && membership.verified);
    document.body.classList.toggle("membership-pending", false);
    document.body.classList.toggle("membership-verified", ready);
    document.body.classList.remove("membership-restricted");
    if(admin){const heading=document.querySelector(".home-follow-heading b"),note=document.querySelector(".home-follow-heading p");if(heading)heading.textContent="管理员白名单";if(note)note.textContent="当前账号已豁免社群核验。";$("#adminPoolPanel").hidden=false;loadAdminPools();}
    $("#membershipCheckMessage").textContent = admin ? "管理员白名单：无需社群核验。" : ready ? "两项社群资格均已核验通过。" : "请加入未通过的群组，然后点击重新核验。";
    $("#followGateStatus").textContent = admin ? "管理员白名单已由服务端确认。" : ready ? "两项群成员资格已由服务器核验通过。" : "等待服务器核验两个群组成员资格。";
  }

  async function loadAccountBalance() {
    const balance=$("#balance"), state=$("#accountState");
    if(!safeW||!safeW.initData){balance.textContent="登录后可查看";state.textContent="当前为浏览模式，内部余额、积分和领取资格需登录后读取";$("#upstreamBalanceState").textContent="上游余额：登录后查询真实状态";return;}
    state.textContent="正在读取内部资产…";
    try {
      const data=await apiRequest("/api/v1/account/balance");
      const balances=Array.isArray(data.walletBalances)?data.walletBalances:[];
      balance.textContent=balances.length?balances.map(x=>Number(x.amount).toFixed(2)+" "+x.currency).join(" / "):"0.00（暂无返现入账）";
      state.textContent="内部积分 "+Number(data.points||0)+" · 可领取资格 "+Number(data.claimCredits||0)+" 次 · 域名 "+Number(data.domainCount||0)+" 个";
      $("#upstreamBalanceState").textContent=String(data.upstreamBalance&&data.upstreamBalance.message||"上游余额暂不可读取");
    } catch(error) { balance.textContent="暂不可读取";state.textContent="内部账本读取失败，可点击刷新重试";$("#upstreamBalanceState").textContent="上游余额："+(error.message||"暂不可读取"); }
  }
  let inviteCode="";
  async function loadBenefits() {
    const status=$("#benefitsStatus");if(!safeW||!safeW.initData){status.textContent="登录后读取积分、领取资格和邀请奖励；签到必须在指定群内完成。";return;}
    status.textContent="正在读取权益账本…";
    try {const [account,invites]=await Promise.all([apiRequest("/api/v1/account/overview"),apiRequest("/api/v1/invites")]);$("#myPoints").textContent=String(account.points||0);$("#myClaimCredits").textContent=String(account.claimCredits||0)+" 次";$("#myInviteCount").textContent=String(invites.qualified||0)+" 人";inviteCode=String(invites.code||"");$("#myInviteProgress").textContent="有效邀请 "+Number(invites.qualified||0)+" 人；5 人解锁下线消费 5% 返现，10 / 15 / 20 人分别额外奖励 2 / 4 / 6 次领取资格。";status.textContent="权益数据已从服务端账本读取；群内每日签到 +10 积分。";}catch(error){status.textContent=error.message||"权益账本暂不可用，可点击刷新重试。";}
  }
  $("#refreshBenefits")?.addEventListener("click",loadBenefits);
  async function redeemPoints(days,button){button.disabled=true;const old=button.textContent;button.textContent="兑换中…";$("#benefitsStatus").textContent="正在提交积分兑换…";try{const result=await apiRequest("/api/v1/points/redeem",{method:"POST",headers:{"Idempotency-Key":window.crypto.randomUUID()},body:{days}});$("#benefitsStatus").textContent="兑换成功，已增加 1 次 "+days+" 天领取资格。";toast("积分兑换成功");await loadBenefits();await loadAccountBalance();}catch(error){$("#benefitsStatus").textContent=error.message||"兑换未完成";}finally{button.disabled=false;button.textContent=old;}}
  $("#redeem90")?.addEventListener("click",e=>redeemPoints(90,e.currentTarget));
  $("#redeem180")?.addEventListener("click",e=>redeemPoints(180,e.currentTarget));
  $("#copyInviteCode")?.addEventListener("click",async()=>{if(!inviteCode){await loadBenefits();}if(!inviteCode){toast("暂时无法读取邀请编号");return;}try{await navigator.clipboard.writeText(inviteCode);toast("邀请编号已复制");}catch{toast("复制失败，请稍后重试");}});
  $("#copyCheckinCommand")?.addEventListener("click",async()=>{try{await navigator.clipboard.writeText("/checkin");$("#benefitsStatus").textContent="已复制 /checkin；请在晴天交流群内发送，私聊不会记分。";}catch{$("#benefitsStatus").textContent="复制失败，请手动输入 /checkin 并在晴天交流群发送。";}});
  $("#bindInvite")?.addEventListener("click",async()=>{const button=$("#bindInvite"),code=$("#inviteBindCode").value.trim();if(!/^\d{4,20}$/.test(code)){$("#benefitsStatus").textContent="邀请编号需为 4–20 位数字。";return;}button.disabled=true;button.textContent="绑定中…";try{const result=await apiRequest("/api/v1/invites/bind",{method:"POST",body:{code}});$("#benefitsStatus").textContent=result.binding?.status==="risk_review"?"邀请关系已记录，因风控规则进入人工复核。":"邀请关系已永久绑定；完成群内签到后计入有效邀请。";$("#inviteBindCode").value="";}catch(error){$("#benefitsStatus").textContent=error.message||"邀请绑定失败。";}finally{button.disabled=false;button.textContent="绑定邀请关系";}});
  async function runMembershipCheck() {
    if (!safeW || !safeW.initData) {
      $("#membershipCheckMessage").textContent = "当前为浏览模式；从机器人入口登录后可读取账户资产。";
      return;
    }
    $("#retryMembershipCheck").disabled = true;
    $("#membershipCheckMessage").textContent = "正在查询两个群组的实时成员状态…";
    try {
      const data = await apiRequest("/api/safew/auth", { method: "POST", body: { initData: safeW.initData } });
      if (!data.authenticated) throw new Error(data.message || "身份验证失败");
      renderMembership(data.membership);
      $("#accountState").textContent = "账号已验证";
      $("#accountSecurityText").textContent = "身份凭证有效，群成员状态由服务器实时核验。";
      $("#boundState").textContent = "已绑定并登录";
      $("#homeMiniappState").textContent = data.membership && data.membership.adminWhitelist ? "管理员白名单" : data.membership && data.membership.verified ? "已通过社群核验" : "等待社群核验";
      if (data.user && data.user.name) $("#profileName").textContent = data.user.name;
    } catch (error) {
      document.body.classList.remove("membership-pending", "membership-restricted");
      $("#membershipCheckMessage").textContent = error.message || "身份核验暂不可用；页面仍可浏览，涉及账号的操作会由服务端单独验证。";
      $("#accountState").textContent = "内部资产暂不可读取；页面仍可浏览";
    } finally {
      $("#retryMembershipCheck").disabled = false;
    }
  }
  $("#retryMembershipCheck").addEventListener("click", runMembershipCheck);
  if (safeW && safeW.initData) {
    // Account ledgers load independently; group checks gate only entitlement operations.
    loadAccountBalance();
    loadBenefits();
    runMembershipCheck();
    window.setInterval(runMembershipCheck, 60000);
  } else {
    document.body.classList.remove("membership-pending", "membership-restricted");
    $("#membershipCheckMessage").textContent = "当前为浏览模式；从机器人小程序入口进入后可完成账号核验。";
    loadAccountBalance();
  }

  $("#homeTransferShortcut")?.addEventListener("click", () => { renderPage("domains"); $("#openTransferForm")?.click(); });
  $("#homeGiftShortcut")?.addEventListener("click", () => { renderPage("domains"); $("#openGiftDialog")?.click(); });
  $("#refreshHomeNotices")?.addEventListener("click", async () => {
    const target = $("#homeNoticeList");
    target.innerHTML = '<div class="empty-card"><b>正在刷新提醒…</b></div>';
    try {
      const data = await apiRequest("/api/v1/notifications");
      const items = Array.isArray(data.notifications) ? data.notifications : Array.isArray(data.items) ? data.items : [];
      target.replaceChildren();
      if (!items.length) { const empty=document.createElement("div"); empty.className="empty-card"; empty.textContent="暂无新提醒：到期、SSL、实例、订单和公告暂无待处理信息。"; target.append(empty); }
      for (const item of items) { const card=document.createElement("div"); card.className="commerce-status"; const title=document.createElement("b"); title.textContent=item.title || item.type || "服务提醒"; const detail=document.createElement("p"); detail.textContent=item.message || item.text || item.status || "状态已更新"; card.append(title,detail); target.append(card); }
    } catch (error) { target.replaceChildren(); const empty=document.createElement("div"); empty.className="empty-card"; const message=document.createElement("p"); message.textContent=error.message || "服务暂时不可用"; const retry=document.createElement("button"); retry.type="button"; retry.textContent="重试"; retry.addEventListener("click",()=>$("#refreshHomeNotices").click()); empty.append("提醒暂不可用",message,retry); target.append(empty); }
  });
  $("#openSupportTicket")?.addEventListener("click",async()=>{const button=$("#openSupportTicket");button.disabled=true;try{const result=await apiRequest("/api/v1/managed",{method:"POST",body:{kind:"tickets",title:"联系客服",payload:{source:"account_support"}}});toast(result.notice||"客服工单已提交");showTab("me");}catch(error){toast(error.message||"客服工单提交失败");}finally{button.disabled=false;}});

  $("#refreshHomeNotices")?.click();
  $("#copyUserId").addEventListener("click", async () => {
    if (!safeUser || safeUser.id === undefined || safeUser.id === null) return;
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        throw new Error("当前环境暂不支持复制");
      }
      await navigator.clipboard.writeText(String(safeUser.id));
      toast("账号编号已复制");
    } catch (error) {
      console.warn("Copying the 聊天账号编号 failed", error);
      toast("当前环境暂不支持复制账号编号");
    }
  });

  const initialPage = pages.includes(window.location.hash.slice(1))
    ? window.location.hash.slice(1)
    : "home";
  const navigationStack = [initialPage];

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
    if (!pages.includes(page) || page === navigationStack[navigationStack.length - 1]) return;
    navigationStack.push(page);
    window.history.pushState({ qtdnsPage: page }, "", `#${page}`);
    renderPage(page);
    if (page === "domains") loadDomains();
    if (page === "orders") loadOrders();
    if (page === "me") loadBenefits();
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

  window.addEventListener("popstate", (event) => {
    const target = event.state && event.state.qtdnsPage;
    if (pages.includes(target)) {
      const targetIndex = navigationStack.lastIndexOf(target);
      if (targetIndex >= 0) {
        navigationStack.splice(targetIndex + 1);
      } else {
        navigationStack.push(target);
      }
      renderPage(target);
      return;
    }

    if (navigationStack.length > 1) navigationStack.pop();
    renderPage(navigationStack[navigationStack.length - 1] || "home");
  });

  if (backButton) safely("back button listener", () => backButton.onClick(goBack));
  renderPage(initialPage);
  requestAnimationFrame(() => setTimeout(() => $("#launch")?.classList.add("hide"), 120));

  const normalizeDomain = (value) => {
    const domain = value.trim().toLowerCase().replace(/\.$/, "");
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

  function renderOrderList() {
    const list = $("#orderList");
    list.replaceChildren();
    const orders = [
      ...serverOrders.map((order) => ({ ...order, localDraft: false })),
      ...localOrderDrafts.map((order) => ({ ...order, localDraft: true })),
    ];
    if (orders.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-card";
      const icon = document.createElement("div");
      icon.className = "empty-icon";
      icon.textContent = "单";
      const title = document.createElement("b");
      title.textContent = "暂无订单数据";
      const description = document.createElement("p");
      description.textContent = "接入服务端后，订单状态会在这里同步。";
      empty.append(icon, title, description);
      list.append(empty);
      return;
    }

    orders.forEach((order) => {
      const card = document.createElement("article");
      card.className = "commerce-card";
      card.dataset.orderType=String(order.kind||order.type||"domain").toLowerCase();
      const heading = document.createElement("div");
      heading.className = "commerce-card-heading";
      const title = document.createElement("b");
      title.textContent = order.localDraft ? "本地购买意向" : `订单 ${String(order.id || "")}`;
      const status = document.createElement("span");
      status.className = order.localDraft ? "draft-badge" : "service-badge";
      status.textContent = order.localDraft ? "草稿 · 非订单" : String(order.status || "状态未知");
      heading.append(title, status);
      const items = document.createElement("p");
      items.className = "commerce-card-summary";
      const domains = Array.isArray(order.items) ? order.items.map((item) => (item.domain || "域名") + "（" + (Number(item.years) || 1) + " 年）") : [];
      if (domains.length === 0 && order.domain) domains.push(order.domain + "（" + (Number(order.years) || 1) + " 年）");
      items.textContent = domains.length ? domains.join("、") : "未返回域名明细";
      card.append(heading, items);
      if (!order.localDraft) {
        const meta=document.createElement("p");meta.className="commerce-card-summary";
        meta.textContent="金额："+String(order.currency||"")+" "+String(order.amount??"--")+" · 支付："+String(order.paymentStatus||"未知")+" · 注册："+String(order.registrationStatus||"未知");
        const actions=document.createElement("div");actions.className="commerce-card-actions";
        const detail=document.createElement("button");detail.type="button";detail.textContent="刷新状态";
        detail.addEventListener("click",async()=>{detail.disabled=true;try{const r=await apiRequest("/api/v1/orders/"+encodeURIComponent(order.id)+"/status");Object.assign(order,r.order||{});$("#orderStatus").textContent="订单状态已从服务端刷新。";await loadOrders();}catch(e){$("#orderStatus").textContent=e.message||"订单状态刷新失败";}finally{detail.disabled=false;}});
        actions.append(detail);
        if(["quoted","failed","expired"].includes(order.status)){const cancel=document.createElement("button");cancel.type="button";cancel.textContent="取消订单";cancel.addEventListener("click",async()=>{cancel.disabled=true;try{await apiRequest("/api/v1/orders/"+encodeURIComponent(order.id)+"/cancel",{method:"POST",body:{}});$("#orderStatus").textContent="订单已取消。";await loadOrders();}catch(e){$("#orderStatus").textContent=e.message||"取消失败";cancel.disabled=false;}});actions.append(cancel);}
        if(["failed","expired","cancelled"].includes(order.status)){const retry=document.createElement("button");retry.type="button";retry.textContent="重新报价";retry.addEventListener("click",()=>{purchaseCart.push({domain:order.domain,years:order.years||1,availability:"重新报价前需服务端核验"});renderPurchaseCart();showTab("home");$("#cartStatus").textContent="已将域名放回待购清单；需要重新查询报价，未创建新订单。";});actions.append(retry);}
        const more=document.createElement("small");more.className="commerce-card-note";more.textContent="内部订单状态；处理中不代表上游已完成。";
        const details=document.createElement("details");const summary=document.createElement("summary");summary.textContent="订单详情";const pre=document.createElement("pre");pre.textContent=JSON.stringify({订单号:order.id,域名:order.domain,年限:order.years,金额:order.amount,币种:order.currency,订单状态:order.status,支付状态:order.paymentStatus,注册状态:order.registrationStatus,创建时间:order.createdAt,更新时间:order.updatedAt},null,2);details.append(summary,pre);
        card.append(meta,actions,more,details);
      }
      if (order.localDraft) {
        const note = document.createElement("small");
        note.className = "commerce-card-note";
        note.textContent = "仅保存在当前页面会话，未提交订单，也未产生费用。";
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "text-button danger-text";
        remove.textContent = "删除本地草稿";
        remove.setAttribute("aria-label", `删除本地购买意向 ${order.id}`);
        remove.addEventListener("click", () => {
          const index = localOrderDrafts.findIndex((draft) => draft.id === order.id);
          if (index < 0) return;
          localOrderDrafts.splice(index, 1);
          renderOrderList();
          $("#orderStatus").textContent = "本地购买意向已删除；未影响任何服务端订单。";
        });
        const actions = document.createElement("div");
        actions.className = "commerce-card-actions";
        actions.append(remove);
        card.append(note, actions);
      }
      list.append(card);
    });
  }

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
      renderEmptyCommerceList("#domainList", "暂无已同步域名", "域名资产服务接入后，这里会显示服务端确认的域名。");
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
      const statusLabels={preconfigured_external:"管理员预置 · 外部资产",active:"正常",expired:"已到期",pending_dns:"解析待处理"};
      state.textContent = statusLabels[item.status] || String(item.status || "状态未知");
      heading.append(domain, state);
      const meta = document.createElement("p");
      meta.className = "commerce-card-summary";
      meta.textContent = item.managementMode ? "外部解析 / 人工队列 · 未同步上游托管状态 · 未验证注册商控制权" : item.expiresAt ? `到期时间：${String(item.expiresAt)}` : "到期信息暂不可用";
      const actions = document.createElement("div");
      actions.className = "commerce-card-actions";
      const recordsButton = document.createElement("button");
      recordsButton.type = "button";
      recordsButton.className = "text-button";
      recordsButton.textContent = "管理解析";
      recordsButton.addEventListener("click", () => {
        $("#recordDomain").value = item.domain;
        updateRecordDomainHint();
        $("#recordStatus").textContent = item.managementMode ? "该域名属于外部二级域名；当前为外部解析 / 人工队列，本系统未接管其 DNS，线上记录不会伪装成已同步。" : "已选择域名；点击刷新以读取实际 DNS 记录。";
        showTab("records");
      });
      actions.append(recordsButton);
      const detail=document.createElement("details");const summary=document.createElement("summary");summary.textContent="域名详情";const info=document.createElement("p");info.textContent="域名："+item.domain+" · 状态："+(item.managementMode?"管理员预置 · 外部解析人工队列":String(item.status||"未知"))+" · "+(item.ownershipVerified===false?"注册商控制权未验证":"到期："+String(item.expiresAt||"暂无数据"));detail.append(summary,info);actions.append(detail);
      for(const [label,action] of [["续费申请","renew"],["NS申请","nameservers"],["域名锁","domain_lock"],["隐私保护","whois_privacy"]]){
        const button=document.createElement("button");button.type="button";button.className="text-button";button.textContent=label;
        button.addEventListener("click",async()=>{button.disabled=true;try{const result=await apiRequest("/api/v1/domains/"+encodeURIComponent(item.domain)+"/actions",{method:"POST",body:{action,payload:{source:"domain_asset"}}});toast(result.notice||"已进入内部处理队列");}catch(e){toast(e.message||"申请未提交");}finally{button.disabled=false;}});
        actions.append(button);
      }
      card.append(heading, meta, actions);
      list.append(card);
    });
  }

  async function loadDomains() {
    if (!apiBase) {
      serverDomains = [];
      renderDomainAssets();
      $("#domainCount").textContent = "服务端 服务接口尚未配置";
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
      $("#homeDomainAssetCount").textContent=serverDomains.length+" 个已领取 / 已购买域名";
      if(data.upstreamStatus==="unauthenticated")$("#domainCount").textContent=serverDomains.length+" 个本人域名资产；上游认证待完成";
      else if(data.upstreamStatus!=="authenticated")$("#domainCount").textContent=serverDomains.length+" 个本人域名资产；上游状态待核验";
      else $("#domainCount").textContent=serverDomains.length+" 个本人域名资产；上游查询已完成";
    } catch (error) {
      $("#domainCount").textContent = `同步失败：${error.message}`;
      renderEmptyCommerceList("#domainList", "域名列表暂不可用", "同步失败不会影响已有域名；稍后可重试。");
    }
  }

  async function loadOrders() {
    renderOrderList();
    if (!apiBase) {
      $("#orderStatus").textContent = "服务端 服务接口尚未配置；仅显示本会话内的本地购买意向草稿。";
      return;
    }
    $("#orderStatus").textContent = "正在同步服务端订单……";
    try {
      const data = await apiRequest("/api/v1/orders");
      if (!Array.isArray(data.orders)) throw new Error("订单列表响应格式无效。");
      serverOrders = data.orders;
      renderOrderList();
      $("#homeOrderAssetCount").textContent=serverOrders.length+" 笔服务端订单";
      $("#orderStatus").textContent = "服务端订单同步完成；本地购买意向仍不是订单。";
    } catch (error) {
      $("#orderStatus").textContent = `订单同步失败：${error.message}；本地草稿仍保留在当前页面。`;
      renderOrderList();
    }
  }

  const subdomainIntents = [];

  function renderSubdomainIntents() {
    const list = $("#subdomainIntentList");
    list.replaceChildren();
    if (subdomainIntents.length === 0) {
      renderEmptyCommerceList("#subdomainIntentList", "暂无领取预览", "服务端配置可领取后缀后，可在此整理申请信息。");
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
      status.textContent = serverClaim ? (claimLabels[intent.status]||"服务端记录 · "+String(intent.status||"处理中")) : "本地预览 · 未提交";
      heading.append(domain, status);
      const note = document.createElement("p");
      note.className = "commerce-card-summary";
      note.textContent = serverClaim ? "服务端已保存该领取记录；DNS 状态："+String(intent.status||"待核验")+"。页面展示不代表 DNS 已生效。" : "未向服务端提交领取请求；域名尚未创建。";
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
    const list=$("#adminPoolList"),status=$("#adminPoolStatus");if(!list||$("#adminPoolPanel").hidden)return;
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
      [suffixSelect,homeSuffixSelect].filter(Boolean).forEach(select=>select.replaceChildren(new Option("服务端未配置基础池", "")));
      $("#subdomainOptionsStatus").textContent = "服务接口尚未配置；没有可验证的领取基础池。";
      return;
    }
    $("#subdomainOptionsStatus").textContent = "正在读取服务端允许领取的后缀……";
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
        ? "后缀由服务端提供；提交后会由服务器执行一次性领取校验。"
        : "服务端暂未配置可领取后缀。";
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
  $("#openSubdomainDialog").addEventListener("click", async () => {
    $("#subdomainPrefix").value = "";
    $("#subdomainClaimStatus").textContent = "";
    $("#subdomainDialog").showModal();
    $("#subdomainPrefix").focus();
    await loadSubdomainOptions();
    await loadSubdomainClaims().catch((error) => { $("#subdomainClaimStatus").textContent = error.message || "领取记录暂不可用。"; });
  });
  $("#closeSubdomainDialog").addEventListener("click", () => $("#subdomainDialog").close());
  $("#cancelSubdomain").addEventListener("click", () => $("#subdomainDialog").close());
  $("#subdomainPrefix").addEventListener("input", () => {
    const prefix=$("#subdomainPrefix").value.trim().toLowerCase(),suffix=$("#subdomainSuffix").value;
    const valid=/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(prefix);
    $("#subdomainPrefix").setCustomValidity(valid?"":"前缀需为 1–63 位字母、数字或连字符。");
    $("#subdomainOptionsStatus").textContent=valid&&suffix?"预览："+prefix+suffix+"；仍需服务端核验后才能领取。":"输入有效前缀以预览完整域名。";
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

  let formalSearchTimer=null;
  $("#domainInput").addEventListener("input",()=>{if(formalSearchTimer)clearTimeout(formalSearchTimer);const value=$("#domainInput").value.trim();if(value.length<2)return;formalSearchTimer=window.setTimeout(()=>$("#domainSearchForm").requestSubmit(),650);});
  $("#domainSuffix").addEventListener("change",()=>{if($("#domainInput").value.trim().length>=2)$("#domainSearchForm").requestSubmit();});
  $("#domainSearchForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = $("#domainInput").value.trim().toLowerCase().replace(/\s/g, "");
    if (!name) {
      invalidateCurrentSearch();
      $("#searchMessage").textContent = "请输入想查询的域名名称。";
      $("#domainInput").focus();
      return;
    }
    const candidate = name.includes(".") ? name : name + $("#domainSuffix").value;
    const domain = normalizeDomain(candidate);
    if (!domain) {
      invalidateCurrentSearch();
      $("#searchMessage").textContent = "域名格式不正确，请检查名称和后缀。";
      $("#domainInput").focus();
      return;
    }
    const sequence = ++searchSequence;
    const years = Number($("#domainYears").value);
    currentSearch = { domain, years, available: null };
    rememberRecentSearch(domain);
    $("#domainSearchResult").hidden = false;
    $("#searchResultDomain").textContent = domain;
    $("#addDomainToCart").disabled = true;
    $("#searchResultStatus").textContent = apiBase
      ? "正在通过业务服务查询可用性和价格……"
      : "格式正确；服务端未配置，尚未查询可用性或价格。";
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
        $("#searchResultStatus").textContent="匹配到 "+matches.length+" 个内部二级域名资产；外部解析 / 人工队列，不属于正式域名购买。";
        $("#searchMessage").textContent="选择域名后可打开“我的域名”查看详情和管理。";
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
          price=` 服务端报价：${String(priced.currency||"")} ${String(priced.price)}。`;
        } catch (quoteError) { price=" 报价暂不可用："+(quoteError.message||"请稍后重试")+"。"; }
        $("#searchResultStatus").textContent = `服务端报告该域名可注册；这不是购买确认。${price}`;
        $("#searchMessage").textContent = "可用性查询完成，加入清单仍不会购买域名。";
        $("#addDomainToCart").disabled = !currentSearch.quoteId;
      } else {
        $("#searchResultStatus").textContent = "服务端报告该域名当前不可注册。";
        $("#searchMessage").textContent = "域名不可注册，请尝试其他名称或后缀。";
        $("#addDomainToCart").disabled = true;
      }
    } catch (error) {
      if (sequence !== searchSequence) return;
      currentSearch.available = null;
      $("#searchResultStatus").textContent = "上游认证未完成/暂不可查询："+error.message+"；未确认可用性或价格。";
      $("#searchMessage").textContent = "未取得真实上游查询结果；不能将此域名标记为可购买。";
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
      availability: "已取得服务端真实可用性与报价，尚未购买", quoteId: currentSearch.quoteId, price: currentSearch.price, currency: currentSearch.currency,
    });
    renderPurchaseCart();
    $("#cartStatus").textContent = "已加入本地待购清单；未创建订单、未提交服务端、未扣款。";
  });

  $("#createOrderDraft").addEventListener("click", async () => {
    if (purchaseCart.length === 0) return;
    const items = purchaseCart.map((item) => ({ ...item }));
    const quotes = [];
    try {
      for (const item of items) {
        quotes.push(await apiRequest("/api/v1/orders/quote", { method: "POST", body: { domain: item.domain, years: item.years } }));
      }
      const summary = quotes.map((q) => q.domain + " · " + q.years + " 年 · " + q.currency + " " + q.price).join("\n");
      if (!window.confirm("请确认域名报价。确认后将创建订单并进入支付/注册流程：\n\n" + summary)) return;
      const created = [];
      for (const quote of quotes) {
        const result = await apiRequest("/api/v1/orders", {
          method: "POST", headers: { "Idempotency-Key": window.crypto.randomUUID() },
          body: { domain: quote.domain, years: quote.years, quoteId: quote.quoteId },
        });
        const order = result.order;
        created.push(order);
        const submitted = await apiRequest("/api/v1/orders/" + encodeURIComponent(order.id) + "/confirm", { method: "POST", body: {} });
        if (submitted.confirmationRequired) {
          if (!window.confirm(order.domain + " 需要第二步确认。确认继续提交注册？")) continue;
          await apiRequest("/api/v1/orders/" + encodeURIComponent(order.id) + "/accept", { method: "POST", body: {} });
        }
        for (let attempt = 0; attempt < 5; attempt += 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 700));
          const status = await apiRequest("/api/v1/orders/" + encodeURIComponent(order.id) + "/status");
          if (["succeeded", "failed", "expired"].includes(status.order.status)) break;
        }
      }
      purchaseCart.splice(0, purchaseCart.length);
      renderPurchaseCart();
      await loadOrders();
      $("#cartStatus").textContent = "已处理 " + created.length + " 个订单；请在订单页查看最终状态。";
      toast("订单流程已提交");
    } catch (error) {
      $("#cartStatus").textContent = error.message || "订单流程未完成；请检查订单页状态，避免重复提交。";
    }
  });

  renderPurchaseCart();
  renderOrderList();

  const giftDialog = $("#giftDialog");
  const giftDomainInput = $("#giftDomain");
  const giftDomainPicker=document.createElement("select");giftDomainPicker.setAttribute("aria-label","从我的域名选择赠送对象");
  giftDomainPicker.innerHTML='<option value="">从我的域名选择（也可手动输入）</option>';
  giftDomainInput.before(giftDomainPicker);
  const giftPreview=document.createElement("p");giftPreview.className="commerce-status";giftPreview.setAttribute("aria-live","polite");giftDomainInput.after(giftPreview);
  giftDomainPicker.addEventListener("change",()=>{if(giftDomainPicker.value)giftDomainInput.value=giftDomainPicker.value;giftPreview.textContent=normalizeDomain(giftDomainInput.value)?"预览：将提交 "+normalizeDomain(giftDomainInput.value)+" 的赠送审核，不会立即转移。":"请选择或输入有效域名。";});
  $("#openGiftDialog").addEventListener("click", async () => {
    giftDomainInput.value = normalizeDomain($("#recordDomain").value) || "";
    giftDomainPicker.replaceChildren(new Option("从我的域名选择（也可手动输入）",""));
    for(const item of serverDomains)giftDomainPicker.add(new Option(item.domain,item.domain));
    try{const claims=await apiRequest("/api/v1/subdomains/claims");for(const item of claims.claims||[])giftDomainPicker.add(new Option(item.domain,item.domain));}catch{}
    giftPreview.textContent=giftDomainInput.value?"预览："+giftDomainInput.value+"；提交后进入人工审核。":"请选择或输入要赠送的域名。";
    $("#giftRecipient").value = "";
    giftDialog.showModal();
    giftDomainInput.focus();
  });
  $("#closeGiftDialog").addEventListener("click", () => giftDialog.close());
  $("#cancelGift").addEventListener("click", () => giftDialog.close());
  $("#giftForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const domain = normalizeDomain(giftDomainInput.value);
    const recipient = $("#giftRecipient").value.trim();
    if (!domain) { giftDomainInput.setCustomValidity("请输入有效域名，例如 example.com。"); giftDomainInput.reportValidity(); return; }
    giftDomainInput.setCustomValidity("");
    if (!recipient) { $("#giftRecipient").setCustomValidity("请输入接收方用户编号。"); $("#giftRecipient").reportValidity(); return; }
    $("#giftRecipient").setCustomValidity("");
    try {
      const result=await apiRequest('/api/v1/domains/'+encodeURIComponent(domain)+'/actions',{method:"POST",body:{action:"gift",payload:{recipient}}});
      $("#giftStatus").textContent=(result.notice||"赠送申请已提交，等待审核。")+" 状态："+String(result.item?.status||"已提交")+"（内部审核队列，未执行域名转移）。";
      giftDialog.close();toast("赠送申请已提交");
    } catch(error) { $("#giftStatus").textContent=error.message||"赠送申请提交失败。"; }
  });
  $("#giftDomain").addEventListener("input", () => {giftDomainInput.setCustomValidity("");giftPreview.textContent=normalizeDomain(giftDomainInput.value)?"预览："+normalizeDomain(giftDomainInput.value)+"；提交后进入人工审核。":"请输入有效域名。";});
  $("#giftRecipient").addEventListener("input", () => $("#giftRecipient").setCustomValidity(""));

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
      badge.textContent = record.serverRecord ? "服务端记录" : "本地草稿 · 未同步";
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
          $("#recordStatus").textContent = record.serverRecord ? "服务端 DNS 记录已删除。" : "本地草稿已移除。";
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
      $("#recordStatus").textContent = result.dryRun ? "DNS 记录已通过模拟环境校验并保存。" : "DNS 记录已提交，正在生效。";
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
      $("#recordStatus").textContent = "已从服务端读取 " + domain + " 的 " + (data.items || []).length + " 条记录。";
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
  const domainOps=servicePanel("page-domains","domainOpsPanel","域名服务申请","转入、转出、续费、自动续费、域名锁、隐私、NS 和联系人操作均会生成可查询的服务申请；未接入的外部操作进入内部交付队列，不会伪称已执行。");
  if(domainOps){
    const domainSearch=document.createElement("input");domainSearch.type="search";domainSearch.placeholder="搜索我的域名";domainSearch.setAttribute("aria-label","搜索我的域名");
    const domainStatus=document.createElement("select");domainStatus.innerHTML='<option value="">全部状态</option><option value="active">正常</option><option value="expired">已到期</option><option value="pending">处理中</option>';
    const filterDomains=()=>{document.querySelectorAll("#domainList .commerce-card").forEach(card=>{const t=card.textContent.toLowerCase();card.hidden=Boolean((domainSearch.value&&!t.includes(domainSearch.value.toLowerCase()))||(domainStatus.value&&!t.includes(domainStatus.value)));});};
    domainSearch.addEventListener("input",filterDomains);domainStatus.addEventListener("change",filterDomains);domainOps.append(domainSearch,domainStatus);
    const form=document.createElement("form"); form.className="stack-form";
    form.innerHTML='<label>域名<input name="domain" required placeholder="example.com"></label><label>转移码 / EPP Code（仅转入时填写）<input name="authCode" autocomplete="off" maxlength="256" placeholder="转入域名所需授权码"></label><label>操作<select name="action"><option value="transfer_in">域名转入</option><option value="transfer_out">域名转出</option><option value="renew">域名续费</option><option value="auto_renew">自动续费设置</option><option value="domain_lock">域名锁</option><option value="whois_privacy">WHOIS 隐私</option><option value="nameservers">NS 修改</option><option value="contact_update">联系人托管</option><option value="ssl_issue">申请 SSL</option><option value="ssl_renew">续期 SSL</option><option value="force_https">强制 HTTPS</option><option value="dns_propagation">DNS 生效检测</option><option value="mail_auth_check">邮件认证检测</option><option value="expiry_monitor">到期监控</option><option value="park_domain">域名停放</option></select></label><label>申请说明<input name="details" maxlength="500" placeholder="填写必要信息"></label><button type="submit">提交服务申请</button><output aria-live="polite"></output>';
    form.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(form),domain=normalizeDomain(String(f.get("domain")||""));if(!domain){form.querySelector("output").textContent="域名格式不正确。";return;}const out=form.querySelector("output");out.textContent="正在提交…";try{const result=await apiRequest('/api/v1/domains/'+encodeURIComponent(domain)+'/actions',{method:"POST",body:{action:f.get("action"),payload:{details:f.get("details"),authCode:f.get("authCode")}}});out.textContent=(result.notice||"申请已提交。")+" 状态："+String(result.item?.status||"已提交")+(result.item?.fulfillment==="internal_queue"?"（内部队列，未执行上游变更）":"");form.reset();}catch(err){out.textContent=err.message||"提交失败，请稍后重试。";}});
    domainOps.append(form);
  }
  const orderTools=servicePanel("page-orders","orderToolsPanel","订单检索","按关键词和状态筛选当前账号的订单。取消仅对尚未处理的订单开放。");
  if(orderTools){
    const search=document.createElement("input");search.type="search";search.placeholder="搜索订单编号或域名";search.setAttribute("aria-label","搜索订单");
    const status=document.createElement("select");status.innerHTML='<option value="">全部状态</option><option>quoted</option><option>processing</option><option>payment_confirmed</option><option>succeeded</option><option>failed</option><option>expired</option><option>cancelled</option>';
    const kind=document.createElement("select");kind.setAttribute("aria-label","订单类型");kind.innerHTML='<option value="">全部类型</option><option value="domain">域名订单</option><option value="service">服务订单</option>';
    const output=document.createElement("output");output.textContent="输入关键词或选择类型、状态筛选订单列表。";
    const apply=()=>{let n=0;document.querySelectorAll("#orderList .commerce-card").forEach(card=>{const typeOk=!kind.value||(kind.value==="service"?card.dataset.orderType!=="domain":card.dataset.orderType==="domain");const ok=typeOk&&(!search.value||card.textContent.toLowerCase().includes(search.value.toLowerCase()))&&(!status.value||card.textContent.includes(status.value));card.hidden=!ok;if(ok)n++;});output.textContent='显示 '+n+' 条订单';};
    search.addEventListener("input",apply);status.addEventListener("change",apply);kind.addEventListener("change",apply);orderTools.append(search,kind,status,output);
  }
  const recordTools=servicePanel("page-records","recordToolsPanel","解析模板与批量工具","模板会填入解析编辑器；批量记录会逐条校验后提交到当前域名。真实 DNS 写入开关关闭时，服务端会拒绝写入。");
  if(recordTools){
    const template=document.createElement("select");template.innerHTML='<option value="">选择解析模板</option><option value="web">网站 A + www CNAME</option><option value="mail">邮件 MX + SPF</option><option value="srv">SRV 示例</option>';
    const bulk=document.createElement("textarea");bulk.rows=4;bulk.placeholder="批量记录，每行：类型,主机,记录值,TTL,优先级";
    const apply=document.createElement("button");apply.type="button";apply.textContent="应用模板";
    const submit=document.createElement("button");submit.type="button";submit.textContent="提交批量解析";
    const output=document.createElement("output");
    template.addEventListener("change",()=>{const d=normalizeDomain(recordDomainInput.value);if(!d){output.textContent="请先填写解析域名。";return;}const rows={web:['A,@,192.0.2.10,300,','CNAME,www,'+d+',300,'],mail:['MX,@,mail.'+d+',3600,10','TXT,@,"v=spf1 mx -all",3600,'],srv:['_service._tcp,SRV,0 5 5060 sip.'+d+',3600,']};bulk.value=(rows[template.value]||[]).join('\n');});
    apply.addEventListener("click",()=>{const lines=bulk.value.split(/\r?\n/).filter(Boolean);if(!lines.length){output.textContent="请先选择模板或填写批量记录。";return;}output.textContent='已载入 '+lines.length+' 行；点击提交批量解析进行服务端校验。';});
    submit.addEventListener("click",async()=>{const domain=normalizeDomain(recordDomainInput.value);if(!domain){output.textContent="请先填写有效域名。";return;}const items=[];for(const line of bulk.value.split(/\r?\n/).filter(Boolean)){const parts=line.split(',');let [type,name,address,ttl,priority]=parts;if(type==="_service._tcp"){[name,type,address,ttl]=parts;}type=String(type||"").trim().toUpperCase();items.push({type,name:String(name||"").trim(),address:String(address||"").replace(/^"|"$/g,""),ttl:Number(ttl||300),priority:priority===""||priority===undefined?undefined:Number(priority)});}try{const result=await apiRequest('/api/v1/domains/'+encodeURIComponent(domain)+'/dns-records',{method:"PUT",body:{items}});output.textContent=result.dryRun?"模拟校验已保存，未写入真实 DNS。":result.applied?"批量解析已由服务端接受。":"批量请求已返回，仍需刷新核对记录。";}catch(err){output.textContent=err.message||"批量提交失败。";}});
    recordTools.append(template,bulk,apply,submit,output);
  }
  const meTools=servicePanel("page-me","meToolsPanel","托管、工单与增值服务","未接入外部基础设施的能力统一进入内部交付队列；创建申请后可在此查询状态，不会虚构 VPS 或证书已创建。");
  if(meTools){
    const form=document.createElement("form");form.className="stack-form";
    form.innerHTML='<label>服务类型<select name="kind"><option value="instances">VPS / VPN / 代理 / 轻容器 / 静态托管</option><option value="tickets">工单 / 申诉</option><option value="monitors">HTTP / SSL / 到期 / DNS 监控</option><option value="mailRoutes">邮件转发 / 别名</option><option value="certificates">SSL 证书</option><option value="backups">备份 / 恢复</option><option value="invites">邀请 / 积分 / 代金券</option></select></label><label>申请标题<input name="title" required maxlength="160" placeholder="例如：创建轻容器实例"></label><label>关联域名<input name="domain" placeholder="example.com"></label><label>需求说明<textarea name="details" rows="3" maxlength="2000" placeholder="填写套餐、配置或问题说明"></textarea></label><button type="submit">提交申请</button><output aria-live="polite"></output></form>';
    const queueSearch=document.createElement("input");queueSearch.type="search";queueSearch.placeholder="搜索工单、监控、证书、备份或邀请";queueSearch.setAttribute("aria-label","搜索我的服务申请");
    const queueStatus=document.createElement("select");queueStatus.setAttribute("aria-label","筛选申请状态");queueStatus.innerHTML='<option value="">全部处理状态</option><option value="queued_for_manual_delivery">已提交 / 处理中</option><option value="mock_queued">模拟队列</option><option value="processed">已处理</option><option value="needs_manual">需人工</option>';
    const list=document.createElement("div");list.className="commerce-list";const refresh=document.createElement("button");refresh.type="button";refresh.textContent="刷新我的申请";
    queueSearch.addEventListener("input",()=>document.querySelectorAll("#managedQueueList .commerce-card").forEach(card=>card.hidden=!card.textContent.toLowerCase().includes(queueSearch.value.toLowerCase())));
    queueStatus.addEventListener("change",()=>document.querySelectorAll("#managedQueueList .commerce-card").forEach(card=>card.hidden=Boolean(queueStatus.value&&!card.dataset.status?.includes(queueStatus.value))));
    list.id="managedQueueList";
    async function loadManaged(){list.replaceChildren();const loading=document.createElement("p");loading.textContent="正在刷新申请与工单…";list.append(loading);const kinds=["instances","tickets","monitors","mailRoutes","certificates","backups","invites","domainActions"];try{const results=await Promise.all(kinds.map(kind=>apiRequest('/api/v1/managed?kind='+kind)));for(const result of results)for(const item of result.items||[]){const card=document.createElement("article");card.className="commerce-card";const title=document.createElement("b");title.textContent=item.title;const state=document.createElement("p");const labels={queued_for_manual_delivery:"已提交 · 处理中",mock_queued:"模拟队列 · 未执行",needs_manual:"需人工",processed:"已处理",completed:"已处理"};state.textContent='处理状态：'+(labels[item.status]||item.status)+' · '+new Date(item.createdAt).toLocaleString();card.dataset.status=item.status;card.append(title,state);list.append(card);}if(!list.children.length){const empty=document.createElement("p");empty.textContent="暂无服务申请。";list.append(empty);}}catch(err){const msg=document.createElement("p");msg.textContent=err.message||"暂时无法读取申请。";list.append(msg);}}
    form.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(form),out=form.querySelector("output");out.textContent="正在提交…";try{const result=await apiRequest('/api/v1/managed',{method:"POST",body:{kind:f.get("kind"),title:f.get("title"),domain:f.get("domain"),payload:{details:f.get("details")}}});out.textContent=(result.notice||"申请已创建。")+" 状态："+String(result.item?.status||"已提交")+"；履约方式："+String(result.item?.fulfillment||"内部队列")+"。";form.reset();await loadManaged();}catch(err){out.textContent=err.message||"提交失败。";}});
    const assetHeading=document.createElement("h3");assetHeading.textContent="我的资产";
    const assetSearch=document.createElement("input");assetSearch.type="search";assetSearch.placeholder="搜索资产域名";assetSearch.setAttribute("aria-label","搜索我的资产");
    const assetRefresh=document.createElement("button");assetRefresh.type="button";assetRefresh.textContent="刷新资产";
    const assetList=document.createElement("div");assetList.className="commerce-list";
    assetSearch.addEventListener("input",()=>document.querySelectorAll("#myAssetList .commerce-card").forEach(card=>card.hidden=!card.textContent.toLowerCase().includes(assetSearch.value.toLowerCase())));
    assetList.id="myAssetList";
    async function loadMyAssets(){assetList.replaceChildren();const loading=document.createElement("p");loading.textContent="正在读取资产…";assetList.append(loading);try{const data=await apiRequest("/api/v1/domains");assetList.replaceChildren();const items=data.domains||[];if(!items.length){const empty=document.createElement("p");empty.textContent="暂无已同步域名资产。";assetList.append(empty);return;}for(const item of items){const card=document.createElement("article");card.className="commerce-card";const name=document.createElement("b");name.textContent=item.domain||item.name||"域名";const state=document.createElement("p");state.textContent="状态："+String(item.status||"服务端未返回");card.append(name,state);assetList.append(card);}}catch(err){assetList.replaceChildren();const error=document.createElement("p");error.textContent=err.message||"资产读取失败";const retry=document.createElement("button");retry.type="button";retry.textContent="重试";retry.addEventListener("click",loadMyAssets);assetList.append(error,retry);}}
    assetRefresh.addEventListener("click",loadMyAssets);
    refresh.addEventListener("click",loadManaged);meTools.append(form,queueSearch,queueStatus,refresh,list,assetHeading,assetSearch,assetRefresh,assetList);loadManaged();loadMyAssets();
  }
  const homeTools=servicePanel("page-home","homeLivePanel","实时服务提醒","提醒数据来自当前账号服务端记录。");
  if(homeTools){const output=document.createElement("div");const refresh=document.createElement("button");refresh.type="button";refresh.textContent="刷新提醒";refresh.addEventListener("click",async()=>{output.textContent="正在读取…";try{const data=await apiRequest('/api/v1/notifications');output.textContent=(data.items||[]).map(x=>x.text+' · '+x.status).join('\n')||"暂无提醒";output.style.whiteSpace="pre-wrap";}catch(err){output.textContent=err.message||"提醒读取失败";}});homeTools.append(refresh,output);}
  document.getElementById("homePurchaseShortcut")?.addEventListener("click",()=>{renderPage("home");document.getElementById("domainInput")?.focus();document.querySelector(".search-panel")?.scrollIntoView({behavior:"smooth",block:"center"});});
  const transferButton=document.getElementById("openTransferForm");
  if(transferButton)transferButton.addEventListener("click",()=>{domainOps.scrollIntoView({behavior:"smooth",block:"center"});const action=domainOps.querySelector('select[name="action"]');if(action)action.value="transfer_in";});
  if (initialPage === "me") { /* panels are initialized above */ }
  // SafeW identity and group membership are verified together at initial launch.
})();
