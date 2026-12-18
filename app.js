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
    $("#welcomeName").textContent = displayName || "欢迎回来";
    $("#profileName").textContent = displayName || "聊天账号用户";
    $("#profileId").textContent = `账号编号：${safeUser.id}`;
    $("#homeIdentityState").textContent = "身份已读取";
    $("#accountSecurityText").textContent = "聊天身份已读取；正式登录状态仍以服务端验证结果为准。";
    $("#copyUserId").disabled = safeUser.id === undefined || safeUser.id === null;
  } else {
    $("#welcomeName").textContent = "欢迎使用晴天域礼";
    $("#profileName").textContent = "尚未获取聊天身份";
    $("#profileId").textContent = "请从机器人聊天入口进入小程序";
    $("#boundState").textContent = "等待绑定";
    $("#homeIdentityState").textContent = "等待机器人身份";
  }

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

  $("#domainSearchForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = $("#domainInput").value.trim().toLowerCase().replace(/\s/g, "");
    if (!name) {
      $("#searchMessage").textContent = "请输入想查询的域名名称。";
      $("#domainInput").focus();
      return;
    }
    const candidate = name.includes(".") ? name : name + $("#domainSuffix").value;
    const domain = normalizeDomain(candidate);
    if (!domain) {
      $("#searchMessage").textContent = "域名格式不正确，请检查名称和后缀。";
      $("#domainInput").focus();
      return;
    }
    $("#searchMessage").textContent = `格式正确：${domain}。查询服务尚未接通，未发起线上查询。`;
  });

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
          $("#homeIdentityState").textContent = "服务端已验证";
          $("#accountSecurityText").textContent = "服务端已验证本次身份凭证。";
          $("#boundState").textContent = "已绑定并登录";
          if (data.user && data.user.name) {
            $("#profileName").textContent = data.user.name;
          }
          if (data.balance !== undefined) {
            $("#balance").textContent = `¥${Number(data.balance).toFixed(2)}`;
          }
        })
        .catch(() => {
          $("#accountState").textContent = "身份验证未完成";
          $("#homeIdentityState").textContent = "验证未完成";
          $("#accountSecurityText").textContent = "聊天身份已读取，但服务端验证未完成。";
          $("#boundState").textContent = "待验证";
        });
    } else {
      $("#accountState").textContent = "已读取聊天身份，等待账户服务验证";
    }
  } else {
    $("#accountState").textContent = "请从机器人聊天入口打开小程序";
  }
})();
