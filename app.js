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
    if (!apiBase) throw new Error("业务 API 地址尚未配置。");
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
    if (!response.ok) throw new Error(data.message || `服务暂不可用（${response.status}）。`);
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
    $("#homeIdentityState").textContent = "身份已读取";
    $("#homeMiniappState").textContent = safeW && safeW.initData ? "已连接 · 待验证" : "已读取身份";
    if (safeUser.photo_url || safeUser.photoUrl) {
      $("#homeUserAvatar").src = safeUser.photo_url || safeUser.photoUrl;
      $("#profileAvatar").src = safeUser.photo_url || safeUser.photoUrl;
    }
    $("#accountSecurityText").textContent = "聊天身份已读取；正式绑定状态仍以服务端验证结果为准。";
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
    $("#homeIdentityState").textContent = "等待机器人身份";
  }

  const followChecks = [$("#confirmLoveSo"), $("#confirmQingtianGroup")];
  const followKeys = ["qtdns-follow-loveso", "qtdns-follow-qingtian-group"];
  followChecks.forEach((checkbox, index) => {
    try { checkbox.checked = window.localStorage.getItem(followKeys[index]) === "1"; } catch {}
    checkbox.addEventListener("change", () => {
      try { window.localStorage.setItem(followKeys[index], checkbox.checked ? "1" : "0"); } catch {}
      updateFollowGate();
    });
  });
  function updateFollowGate() {
    const ready = followChecks.every((checkbox) => checkbox.checked);
    $("#launchQTDNSMiniapp").disabled = !ready;
    $("#followGateStatus").textContent = ready
      ? "已完成两项关注确认，可以启动晴天域礼小程序。"
      : `还需完成 ${followChecks.filter((checkbox) => !checkbox.checked).length} 项关注确认。`;
  }
  updateFollowGate();
  $("#launchQTDNSMiniapp").addEventListener("click", () => {
    if (followChecks.some((checkbox) => !checkbox.checked)) {
      updateFollowGate();
      return;
    }
    const miniappUrl = "https://sfw.bar/QTDNSbot/qingtian";
    if (safeW && typeof safeW.openLink === "function") {
      safeW.openLink(miniappUrl);
    } else {
      window.location.assign(miniappUrl);
    }
  });

  $("#copyUserId").addEventListener("click", async () => {
    if (!safeUser || safeUser.id === undefined || safeUser.id === null) return;
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        throw new Error("Clipboard API is unavailable");
      }
      await navigator.clipboard.writeText(String(safeUser.id));
      toast("账号 ID 已复制");
    } catch (error) {
      console.warn("Copying the SafeW user ID failed", error);
      toast("当前环境暂不支持复制账号 ID");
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
  requestAnimationFrame(() => setTimeout(() => $("#launch").classList.add("hide"), 520));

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
      const domains = Array.isArray(order.items)
        ? order.items.map((item) => `${item.domain || "域名"}（${Number(item.years) || 1} 年）`)
        : [];
      items.textContent = domains.length ? domains.join("、") : "未返回域名明细";
      card.append(heading, items);
      if (order.localDraft) {
        const note = document.createElement("small");
        note.className = "commerce-card-note";
        note.textContent = "仅保存在当前页面会话，未提交给 Spaceship，也未产生费用。";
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

  $("#checkServiceHealth").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    if (!apiBase) {
      $("#healthCheckStatus").textContent = "API 地址未配置；没有发起连接请求。";
      return;
    }
    button.disabled = true;
    $("#healthCheckStatus").textContent = "正在检查 API 服务……";
    try {
      const health = await apiRequest("/health");
      if (health.status !== "ok") throw new Error("健康检查未返回正常状态。");
      if (!health.integrations || typeof health.integrations !== "object" || Array.isArray(health.integrations)) {
        throw new Error("健康检查未返回集成状态。");
      }
      const integrationEntries = Object.entries(health.integrations);
      if (integrationEntries.length === 0) throw new Error("健康检查中的集成状态为空。");
      const names = {
        safeWAuth: "SafeW 身份",
        spaceship: "Spaceship",
        domains: "域名管理",
        orders: "订单",
        subdomains: "二级域名",
      };
      const pending = integrationEntries
        .filter(([, state]) => state !== "ready" && state !== "connected")
        .map(([name]) => names[name] || name);
      $("#healthCheckStatus").textContent = pending.length
        ? `API 服务可达；待接入：${pending.join("、")}。`
        : "API 服务可达；未发现待接入项目。";
      $("#homeDomainServiceState").textContent = pending.length ? "业务集成待接入" : "API 已连接";
    } catch (error) {
      $("#healthCheckStatus").textContent = `连接检查失败：${error.message}`;
      $("#homeDomainServiceState").textContent = "暂不可用";
    } finally {
      button.disabled = false;
    }
  });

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
      state.textContent = String(item.status || "状态未知");
      heading.append(domain, state);
      const meta = document.createElement("p");
      meta.className = "commerce-card-summary";
      meta.textContent = item.expiresAt ? `到期时间：${String(item.expiresAt)}` : "到期信息暂不可用";
      const actions = document.createElement("div");
      actions.className = "commerce-card-actions";
      const recordsButton = document.createElement("button");
      recordsButton.type = "button";
      recordsButton.className = "text-button";
      recordsButton.textContent = "管理解析";
      recordsButton.addEventListener("click", () => {
        $("#recordDomain").value = item.domain;
        updateRecordDomainHint();
        showTab("records");
      });
      actions.append(recordsButton);
      card.append(heading, meta, actions);
      list.append(card);
    });
  }

  async function loadDomains() {
    if (!apiBase) {
      serverDomains = [];
      renderDomainAssets();
      $("#domainCount").textContent = "服务端 API 未配置";
      return;
    }
    $("#domainCount").textContent = "正在同步…";
    try {
      const data = await apiRequest("/api/v1/domains");
      if (!Array.isArray(data.domains)) throw new Error("域名列表响应格式无效。");
      serverDomains = data.domains.map((item) => {
        const domain = normalizeDomain(String(item.domain || ""));
        if (!domain) throw new Error("域名列表包含无效域名。");
        return { ...item, domain };
      });
      renderDomainAssets();
      $("#homeDomainServiceState").textContent = "服务端已响应";
    } catch (error) {
      $("#domainCount").textContent = `同步失败：${error.message}`;
      renderEmptyCommerceList("#domainList", "域名列表暂不可用", "同步失败不会影响已有域名；稍后可重试。");
      $("#homeDomainServiceState").textContent = "暂不可用";
    }
  }

  async function loadOrders() {
    renderOrderList();
    if (!apiBase) {
      $("#orderStatus").textContent = "服务端 API 未配置；仅显示本会话内的本地购买意向草稿。";
      return;
    }
    $("#orderStatus").textContent = "正在同步服务端订单……";
    try {
      const data = await apiRequest("/api/v1/orders");
      if (!Array.isArray(data.orders)) throw new Error("订单列表响应格式无效。");
      serverOrders = data.orders;
      renderOrderList();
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
      status.textContent = "本地预览 · 未提交";
      heading.append(domain, status);
      const note = document.createElement("p");
      note.className = "commerce-card-summary";
      note.textContent = "未向服务端提交领取请求；域名尚未创建。";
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

  async function loadSubdomainOptions() {
    const suffixSelect = $("#subdomainSuffix");
    const submitButton = $("#previewSubdomainClaim");
    suffixSelect.replaceChildren(new Option("正在加载可领取后缀…", ""));
    suffixSelect.disabled = true;
    submitButton.disabled = true;
    if (!apiBase) {
      suffixSelect.replaceChildren(new Option("服务端未配置领取后缀", ""));
      $("#subdomainOptionsStatus").textContent = "API 地址未配置；没有可验证的领取后缀。";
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
      suffixSelect.replaceChildren(new Option("选择可领取后缀", ""));
      suffixes.forEach((suffix) => suffixSelect.add(new Option(suffix, suffix)));
      suffixSelect.disabled = suffixes.length === 0;
      submitButton.disabled = suffixes.length === 0;
      $("#subdomainOptionsStatus").textContent = suffixes.length
        ? "后缀由服务端提供；申请预览不会提交或创建域名。"
        : "服务端暂未配置可领取后缀。";
    } catch (error) {
      suffixSelect.replaceChildren(new Option("暂无可用后缀", ""));
      $("#subdomainOptionsStatus").textContent = `无法读取领取选项：${error.message}`;
    }
  }

  $("#refreshDomains").addEventListener("click", loadDomains);
  $("#refreshOrders").addEventListener("click", loadOrders);
  $("#openSubdomainDialog").addEventListener("click", async () => {
    $("#subdomainPrefix").value = "";
    $("#subdomainClaimStatus").textContent = "";
    $("#subdomainDialog").showModal();
    $("#subdomainPrefix").focus();
    await loadSubdomainOptions();
  });
  $("#closeSubdomainDialog").addEventListener("click", () => $("#subdomainDialog").close());
  $("#cancelSubdomain").addEventListener("click", () => $("#subdomainDialog").close());
  $("#subdomainPrefix").addEventListener("input", () => $("#subdomainPrefix").setCustomValidity(""));
  $("#subdomainForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const prefix = $("#subdomainPrefix").value.trim().toLowerCase();
    const suffix = $("#subdomainSuffix").value;
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(prefix)) {
      $("#subdomainPrefix").setCustomValidity("前缀需为 1–63 位字母、数字或连字符，且不能以连字符开头或结尾。");
      $("#subdomainPrefix").reportValidity();
      return;
    }
    $("#subdomainPrefix").setCustomValidity("");
    if (!suffix || $("#subdomainSuffix").disabled) {
      $("#subdomainOptionsStatus").textContent = "没有已验证的可领取后缀，未生成申请预览。";
      return;
    }
    const domain = `${prefix}${suffix}`;
    if (subdomainIntents.some((intent) => intent.domain === domain)) {
      $("#subdomainClaimStatus").textContent = `${domain} 已在本地预览列表中。`;
      return;
    }
    subdomainIntents.unshift({ domain });
    renderSubdomainIntents();
    $("#subdomainClaimStatus").textContent = `已生成 ${domain} 的本地申请预览；未提交给服务端，域名尚未创建。`;
    $("#subdomainDialog").close();
    toast("领取申请预览已生成，未提交或创建");
  });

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
      $("#addDomainToCart").disabled = false;
      return;
    }

    try {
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
        const price = result.price === undefined
          ? ""
          : ` 报价：${String(result.currency || "")}${String(result.price)}。`;
        $("#searchResultStatus").textContent = `服务端报告该域名可注册；这不是购买确认。${price}`;
        $("#searchMessage").textContent = "可用性查询完成，加入清单仍不会购买域名。";
        $("#addDomainToCart").disabled = false;
      } else {
        $("#searchResultStatus").textContent = "服务端报告该域名当前不可注册。";
        $("#searchMessage").textContent = "域名不可注册，请尝试其他名称或后缀。";
        $("#addDomainToCart").disabled = true;
      }
    } catch (error) {
      if (sequence !== searchSequence) return;
      currentSearch.available = null;
      $("#searchResultStatus").textContent = `线上查询未完成：${error.message} 未确认可用性或价格。`;
      $("#searchMessage").textContent = "查询服务不可用；可以保存本地购买意向，但不可据此下单。";
      $("#addDomainToCart").disabled = false;
    }
  });

  $("#addDomainToCart").addEventListener("click", () => {
    if (!currentSearch || currentSearch.available === false) return;
    if (purchaseCart.some((item) => item.domain === currentSearch.domain)) {
      $("#cartStatus").textContent = `${currentSearch.domain} 已在待购清单中。`;
      return;
    }
    purchaseCart.push({
      domain: currentSearch.domain,
      years: currentSearch.years,
      availability: currentSearch.available === true ? "服务端报告可用，尚未购买" : "未核验",
    });
    renderPurchaseCart();
    $("#cartStatus").textContent = "已加入本地待购清单；未创建订单、未提交给 Spaceship、未扣款。";
  });

  $("#createOrderDraft").addEventListener("click", () => {
    if (purchaseCart.length === 0) return;
    localOrderDrafts.unshift({
      id: `draft-${Date.now()}`,
      items: purchaseCart.map((item) => ({ ...item })),
      status: "本地草稿",
    });
    purchaseCart.splice(0, purchaseCart.length);
    renderPurchaseCart();
    renderOrderList();
    $("#cartStatus").textContent = "本地订单草稿已生成；没有创建服务端订单或发起购买。";
    $("#orderStatus").textContent = "本地草稿只在当前页面会话有效，不是订单。";
    toast("本地订单草稿已生成，未提交或扣款");
  });

  renderPurchaseCart();
  renderOrderList();

  const giftDialog = $("#giftDialog");
  const giftDomainInput = $("#giftDomain");
  $("#openGiftDialog").addEventListener("click", () => {
    giftDomainInput.value = normalizeDomain($("#recordDomain").value) || "";
    $("#giftRecipient").value = "";
    giftDialog.showModal();
    giftDomainInput.focus();
  });
  $("#closeGiftDialog").addEventListener("click", () => giftDialog.close());
  $("#cancelGift").addEventListener("click", () => giftDialog.close());
  $("#giftForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const domain = normalizeDomain(giftDomainInput.value);
    const recipient = $("#giftRecipient").value.trim();
    if (!domain) {
      giftDomainInput.setCustomValidity("请输入有效域名，例如 example.com。");
      giftDomainInput.reportValidity();
      return;
    }
    giftDomainInput.setCustomValidity("");
    if (!recipient) {
      $("#giftRecipient").setCustomValidity("请输入接收方 SafeW ID。");
      $("#giftRecipient").reportValidity();
      return;
    }
    $("#giftRecipient").setCustomValidity("");
    $("#giftStatus").textContent = `本地预览：准备将 ${domain} 赠送给 SafeW ID ${recipient}。转让服务未接入，预览未发送，对方未收到通知，域名所有权没有改变。`;
    giftDialog.close();
    toast("本地赠送预览已生成，未发送或转移");
  });
  $("#giftDomain").addEventListener("input", () => giftDomainInput.setCustomValidity(""));
  $("#giftRecipient").addEventListener("input", () => $("#giftRecipient").setCustomValidity(""));

  const recordDomainInput = $("#recordDomain");
  const recordDrafts = [];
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
      badge.textContent = "本地草稿 · 未同步";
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
        $("#recordStatus").textContent = "已复制到当前页面的本地草稿，尚未提交到 DNS 服务。";
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "移除";
      remove.setAttribute("aria-label", `移除 ${name.textContent}`);
      remove.addEventListener("click", () => {
        const index = recordDrafts.findIndex((item) => item.id === record.id);
        if (index >= 0) recordDrafts.splice(index, 1);
        renderRecordDrafts();
        $("#recordStatus").textContent = "本地草稿已移除，线上 DNS 记录未受影响。";
      });
      actions.append(edit, duplicate, remove);
      meta.append(ttl, actions);
      const domainLabel = document.createElement("p");
      domainLabel.className = "record-card-domain";
      domainLabel.textContent = "仅在当前页面暂存，不会提交至 DNS 服务。";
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

  $("#recordDraftForm").addEventListener("submit", (event) => {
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
    renderRecordDrafts();
    $("#recordStatus").textContent = editingId
      ? "本地草稿已更新，尚未提交到 DNS 服务。"
      : "草稿已添加到当前页面，尚未提交到 DNS 服务。";
    $("#recordDialog").close();
    toast(editingId ? "本地草稿已更新，未写入 DNS" : "本地草稿已添加，未写入 DNS");
  });

  recordSearch.addEventListener("input", renderRecordDrafts);
  recordTypeFilter.addEventListener("change", renderRecordDrafts);

  $("#refreshRecords").addEventListener("click", () => {
    const domain = normalizeDomain(recordDomainInput.value);
    if (!domain) {
      $("#recordDomainHint").textContent = "请先输入有效域名，例如 example.com。";
      recordDomainInput.focus();
      return;
    }
    $("#recordStatus").textContent = `尚未接入 ${domain} 的线上解析接口，未发起请求。`;
    toast("解析服务尚未接通，未查询线上记录");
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

  $("#homeDomainServiceState").textContent = apiBase ? "等待服务端验证" : "API 未配置";
  renderSubdomainIntents();
  if (initialPage === "domains") loadDomains();
  if (initialPage === "orders") loadOrders();

  if (safeW && safeW.initData) {
    if (apiBase) {
      apiRequest("/api/safew/auth", {
        method: "POST",
        body: { initData: safeW.initData },
      })
        .then((data) => {
          if (!data.authenticated) throw new Error(data.message || "服务端未确认身份。");
          $("#accountState").textContent = "账号已验证";
          $("#homeIdentityState").textContent = "服务端已验证";
          $("#accountSecurityText").textContent = "服务端已验证本次身份凭证。";
          $("#boundState").textContent = "已绑定并登录";
          $("#homeMiniappState").textContent = "已绑定";
          $("#homeMiniappState").classList.add("is-bound");
          if (data.user && data.user.name) {
            $("#profileName").textContent = data.user.name;
          }
          if (data.balance !== undefined) {
            $("#balance").textContent = `¥${Number(data.balance).toFixed(2)}`;
          }
        })
        .catch((error) => {
          $("#accountState").textContent = `身份验证未完成：${error.message}`;
          $("#homeIdentityState").textContent = "验证未完成";
          $("#accountSecurityText").textContent = `聊天身份已读取，但服务端验证未完成：${error.message}`;
          $("#boundState").textContent = "待验证";
        });
    } else {
      $("#accountState").textContent = "已读取聊天身份，等待账户服务验证";
    }
  } else {
    $("#accountState").textContent = "请从机器人聊天入口打开小程序";
  }
})();