(() => {
  const $ = (selector) => document.querySelector(selector);
  const pages = ["home", "domains", "records", "me"];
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
  let safeUser = null;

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

  if (safeUser) {
    const accountLabel = displayName || "已识别账号";
    $("#userName").textContent = accountLabel;
    $("#userName").title = accountLabel;
    $("#userName").setAttribute("aria-label", accountLabel);
    $("#welcomeName").textContent = displayName || "欢迎回来";
    $("#profileName").textContent = displayName || "聊天账号用户";
    $("#profileId").textContent = `账号编号：${safeUser.id}`;
  } else {
    $("#userName").textContent = "机器人入口";
    $("#userName").title = "请从机器人聊天入口打开小程序";
    $("#userName").setAttribute("aria-label", "请从机器人聊天入口打开小程序");
    $("#welcomeName").textContent = "欢迎使用晴天域礼";
    $("#profileName").textContent = "尚未获取聊天身份";
    $("#profileId").textContent = "请从机器人聊天入口进入小程序";
    $("#boundState").textContent = "等待绑定";
  }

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

  const messages = {
    orders: "订单数据服务尚未接通",
    balance: "账户余额服务尚未接通",
    recharge: "账户充值服务尚未接通",
    support: "请返回机器人聊天窗口联系助手",
  };
  document.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => toast(messages[button.dataset.action] || "该服务正在接入"));
  });

  $("#searchButton").addEventListener("click", () => {
    const name = $("#domainInput").value.trim().toLowerCase().replace(/\s/g, "");
    if (!name) {
      toast("请输入域名名称");
      return;
    }
    const domain = name.includes(".") ? name : name + $("#domainSuffix").value;
    $("#searchMessage").textContent = `已填写查询：${domain}，查询服务接口尚未接通。`;
  });

  $("#refreshRecords").addEventListener("click", () => toast("解析记录服务接口尚未接通"));
  $("#addRecord").addEventListener("click", () => toast("解析服务接通后即可添加记录"));

  const api = window.QTDNS_API_BASE || "";
  if (safeW && safeW.initData) {
    if (api) {
      const base = api.endsWith("/") ? api.slice(0, -1) : api;
      fetch(`${base}/api/safew/auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ initData: safeW.initData }),
      })
        .then(async (response) => {
          const data = await response.json();
          if (!response.ok || !data.authenticated) {
            throw new Error(data.message || "验证失败");
          }
          $("#accountState").textContent = "账号已验证";
          $("#boundState").textContent = "已绑定并登录";
          if (data.user && data.user.name) {
            $("#userName").textContent = data.user.name;
            $("#userName").title = data.user.name;
            $("#userName").setAttribute("aria-label", data.user.name);
            $("#profileName").textContent = data.user.name;
          }
          if (data.balance !== undefined) {
            $("#balance").textContent = `¥${Number(data.balance).toFixed(2)}`;
          }
        })
        .catch(() => {
          $("#accountState").textContent = "身份验证未完成";
          $("#boundState").textContent = "待验证";
        });
    } else {
      $("#accountState").textContent = "已读取聊天身份，等待账户服务验证";
    }
  } else {
    $("#accountState").textContent = "请从机器人聊天入口打开小程序";
  }
})();
