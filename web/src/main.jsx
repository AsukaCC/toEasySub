import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Ban,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Filter,
  Globe2,
  ListPlus,
  LogIn,
  Mail,
  Moon,
  PhoneIncoming,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Sun,
  Trash2,
} from "lucide-react";
import { Badge } from "@asukacc/liquid-sc/badge";
import { Button } from "@asukacc/liquid-sc/button";
import { Card } from "@asukacc/liquid-sc/card";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@asukacc/liquid-sc/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@asukacc/liquid-sc/dropdown-menu";
import { Input } from "@asukacc/liquid-sc/input";
import { Label } from "@asukacc/liquid-sc/label";
import { LiquidLocaleProvider } from "@asukacc/liquid-sc/locale";
import { NativeSelect, NativeSelectOption } from "@asukacc/liquid-sc/native-select";
import { Textarea } from "@asukacc/liquid-sc/textarea";
import { toast, Toaster } from "@asukacc/liquid-sc/toast";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@asukacc/liquid-sc/tooltip";
import { cn } from "@asukacc/liquid-sc/utils";
import "./styles.css";
import { EditAccountDialog } from "./components/EditAccountDialog.jsx";
import { SettingsSheet } from "./components/SettingsSheet.jsx";
import { VirtualJobList } from "./components/VirtualJobList.jsx";
import {
  ACCOUNT_PROXY_STORAGE_KEY,
  apiFetch,
  buildMailRequestConfig,
  countBatchLines,
  formatMailRequestSummary,
  formatMonitorResult,
  formatRelativeMonitorTime,
  formatSmsCountryName,
  inspectCustomSmsEntries,
  JOBS_PAGE_SIZE_STORAGE_KEY,
  localTimestamp,
  MAIL_REQUEST_SETTINGS_KEY,
  mergeJobs,
  normalizeMailRequestSettings,
  parseEmailFilter,
  POLL_INTERVAL_MS,
  readJobsPageSize,
  readLocalTextSetting,
  readMailRequestSettings,
  readResponse,
  readSmsProviderSettings,
  readSub2ApiSettings,
  resolveSmsProvider,
  saveDownloadResponse,
  SMS_PROVIDER_SETTINGS_KEY,
  SUB2API_UPLOAD_SETTINGS_KEY,
  THEME_STORAGE_KEY,
  withSmsProviderDefaults,
  writeLocalJson,
  writeLocalTextSetting,
} from "./lib/console-utils.js";

function App() {
  const [darkMode, setDarkMode] = useState(() => document.documentElement.classList.contains("dark"));
  const [token, setToken] = useState("");
  const [features, setFeatures] = useState({});
  const [jobs, setJobs] = useState([]);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  // Batch & filter dialogs
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchText, setBatchText] = useState("");
  const [batchBusy, setBatchBusy] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterText, setFilterText] = useState("");
  const [emailFilter, setEmailFilter] = useState([]);
  const [taskEmailDraft, setTaskEmailDraft] = useState("");
  const [taskEmailQuery, setTaskEmailQuery] = useState("");

  // List state
  const [expandedJobId, setExpandedJobId] = useState(null);
  const [editingJob, setEditingJob] = useState(null);
  const [selectedJobIds, setSelectedJobIds] = useState(() => new Set());
  const [jobSelectionIndex, setJobSelectionIndex] = useState([]);
  const [batchAction, setBatchAction] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(readJobsPageSize);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 50, total: 0, totalPages: 1 });
  const [stats, setStats] = useState({ active: 0, queued: 0, completed: 0 });

  // Unified Settings Sheet
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState("sub2api");

  // SMS config
  const [smsSettings, setSmsSettings] = useState(readSmsProviderSettings);
  const [smsSettingsDraft, setSmsSettingsDraft] = useState(readSmsProviderSettings);
  const [smsNumberOptions, setSmsNumberOptions] = useState([]);
  const [smsOptionsLoading, setSmsOptionsLoading] = useState(false);

  // Mail API config
  const [mailRequestSettings, setMailRequestSettings] = useState(readMailRequestSettings);
  const [mailRequestSettingsDraft, setMailRequestSettingsDraft] = useState(readMailRequestSettings);
  const [mailRequestSettingsSaving, setMailRequestSettingsSaving] = useState(false);

  // Sub2API config
  const [sub2apiSettings, setSub2apiSettings] = useState(readSub2ApiSettings);
  const [sub2apiSettingsDraft, setSub2apiSettingsDraft] = useState(readSub2ApiSettings);
  const [sub2apiGroups, setSub2apiGroups] = useState([]);
  const [sub2apiProxies, setSub2apiProxies] = useState([]);
  const [sub2apiLoadedConfig, setSub2apiLoadedConfig] = useState(null);
  const [sub2apiGroupsLoading, setSub2apiGroupsLoading] = useState(false);
  const [sub2apiSettingsSaving, setSub2apiSettingsSaving] = useState(false);
  const [sub2apiMonitorChecking, setSub2apiMonitorChecking] = useState(false);
  const [sub2apiMonitorStatus, setSub2apiMonitorStatus] = useState({
    configured: false,
    enabled: false,
    running: false,
    lastCheckAt: null,
    nextCheckAt: null,
    lastError: null,
    lastResult: null,
    intervalMinutes: 5,
  });

  // Account Proxy
  const [accountProxyUrl, setAccountProxyUrl] = useState(() => readLocalTextSetting(ACCOUNT_PROXY_STORAGE_KEY));

  // Deduplicate background polling error toasts
  const lastPollErrorRef = useRef("");

  const notifyError = useCallback((message, title = "操作失败") => {
    const text = String(message || "").trim();
    if (!text) return;
    toast.error({ title, description: text });
  }, []);

  useEffect(() => writeLocalJson(SMS_PROVIDER_SETTINGS_KEY, smsSettings), [smsSettings]);
  useEffect(() => writeLocalJson(MAIL_REQUEST_SETTINGS_KEY, mailRequestSettings), [mailRequestSettings]);
  useEffect(() => writeLocalJson(SUB2API_UPLOAD_SETTINGS_KEY, sub2apiSettings), [sub2apiSettings]);
  useEffect(() => writeLocalTextSetting(ACCOUNT_PROXY_STORAGE_KEY, accountProxyUrl.trim()), [accountProxyUrl]);
  useEffect(() => writeLocalTextSetting(JOBS_PAGE_SIZE_STORAGE_KEY, String(pageSize)), [pageSize]);

  function toggleDarkMode() {
    setDarkMode((current) => {
      const next = !current;
      document.documentElement.classList.toggle("dark", next);
      writeLocalTextSetting(THEME_STORAGE_KEY, next ? "dark" : "light");
      return next;
    });
  }

  useEffect(() => {
    let stopped = false;
    fetch("/api/bootstrap")
      .then(readResponse)
      .then((data) => {
        if (!stopped) {
          setToken(data.token);
          setFeatures(data.features || {});
        }
      })
      .catch((requestError) => notifyError(requestError.message, "初始化失败"));
    return () => {
      stopped = true;
    };
  }, [notifyError]);

  useEffect(() => {
    if (!token) return;
    void apiFetch(token, "/api/mail-request-config", {
      method: "POST",
      body: JSON.stringify({ config: buildMailRequestConfig(mailRequestSettings) }),
    }).catch((requestError) => notifyError(requestError.message, "同步邮件 API 配置失败"));
  }, [token, notifyError]);

  useEffect(() => {
    const next = taskEmailDraft.trim();
    const timer = window.setTimeout(() => {
      setTaskEmailQuery((current) => (current === next ? current : next));
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [taskEmailDraft]);

  useEffect(() => {
    if (!token) return undefined;
    let stopped = false;
    let timer;
    const poll = async () => {
      try {
        const data = emailFilter.length || taskEmailQuery
          ? await apiFetch(token, "/api/jobs/query", {
              method: "POST",
              body: JSON.stringify({ page, pageSize, emails: emailFilter, search: taskEmailQuery }),
            })
          : await apiFetch(token, `/api/jobs?page=${page}&pageSize=${pageSize}`);
        if (!stopped) {
          setJobs(data.jobs);
          setJobSelectionIndex(data.selection || data.jobs);
          setPagination(data.pagination || { page, pageSize, total: data.jobs.length, totalPages: 1 });
          setStats(data.stats || { active: 0, queued: 0, completed: 0 });
          if (data.pagination?.page && data.pagination.page !== page) setPage(data.pagination.page);
          lastPollErrorRef.current = "";
        }
      } catch (requestError) {
        if (!stopped) {
          const message = String(requestError?.message || "连接服务失败");
          if (lastPollErrorRef.current !== message) {
            lastPollErrorRef.current = message;
            notifyError(message, "同步任务列表失败");
          }
        }
      } finally {
        if (!stopped) timer = window.setTimeout(poll, POLL_INTERVAL_MS);
      }
    };
    poll();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [token, page, pageSize, emailFilter, taskEmailQuery, notifyError]);

  useEffect(() => {
    if (!token || !features.sub2apiMonitor) return undefined;
    let stopped = false;
    const load = async () => {
      try {
        const data = await apiFetch(token, "/api/sub2api/monitor");
        if (!stopped) {
          setSub2apiMonitorStatus(data);
          setSub2apiSettings((current) => ({ ...current, monitorEnabled: Boolean(data.enabled) }));
        }
      } catch {}
    };
    void load();
    const timer = window.setInterval(load, 5_000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [token, features.sub2apiMonitor]);

  const pageJobIds = useMemo(() => jobs.map((job) => job.id), [jobs]);
  const smsProviderDefinitions = Array.isArray(features.smsProviders) ? features.smsProviders : [];
  const activeSmsProvider = useMemo(
    () => resolveSmsProvider(smsProviderDefinitions, smsSettings),
    [smsProviderDefinitions, smsSettings],
  );
  const draftSmsProvider = useMemo(
    () => resolveSmsProvider(smsProviderDefinitions, smsSettingsDraft),
    [smsProviderDefinitions, smsSettingsDraft],
  );
  const selectedJobs = useMemo(
    () => jobSelectionIndex.filter((job) => selectedJobIds.has(job.id)),
    [jobSelectionIndex, selectedJobIds],
  );
  const pageSelectedCount = useMemo(
    () => pageJobIds.filter((id) => selectedJobIds.has(id)).length,
    [pageJobIds, selectedJobIds],
  );
  const downloadableSelectedCount = selectedJobs.filter((job) => job.canDownload).length;
  const allPageSelected = pageJobIds.length > 0 && pageSelectedCount === pageJobIds.length;
  const somePageSelected = pageSelectedCount > 0;
  const canDownloadSelected = selectedJobs.length > 0 && selectedJobs.length === selectedJobIds.size
    && downloadableSelectedCount > 0;
  const canReauthorizeSelected = selectedJobs.length > 0 && selectedJobs.length === selectedJobIds.size
    && selectedJobs.every((job) => job.canRegenerate || job.canRetry);
  const forceReloginSelectedCount = selectedJobs.filter((job) => job.canForceRelogin).length;
  const canForceReloginSelected = selectedJobs.length > 0 && selectedJobs.length === selectedJobIds.size
    && forceReloginSelectedCount > 0;
  const canUploadSelected = selectedJobs.length > 0 && downloadableSelectedCount > 0;

  useEffect(() => {
    const valid = new Set(jobSelectionIndex.map((job) => job.id));
    setSelectedJobIds((current) => {
      const next = new Set([...current].filter((id) => valid.has(id)));
      if (next.size === current.size && [...next].every((id) => current.has(id))) return current;
      return next;
    });
  }, [jobSelectionIndex]);

  useEffect(() => {
    setExpandedJobId(null);
  }, [page, pageSize]);

  function openSettings(tab = "sub2api") {
    setSub2apiSettingsDraft({ ...sub2apiSettings, monitorEnabled: Boolean(sub2apiMonitorStatus.enabled) });
    setSmsSettingsDraft(withSmsProviderDefaults(smsProviderDefinitions, smsSettings));
    setMailRequestSettingsDraft({ ...mailRequestSettings });
    setSettingsTab(tab);
    setSettingsOpen(true);
  }

  function addSub2ApiAccountsToBatch(emails) {
    setBatchText((current) => {
      const existing = new Set(
        current
          .split(/\r?\n/)
          .map((line) => (line.match(/[^\s|,;:]+@[^\s|,;:-]+(?:-[^\s|,;:-]+)*/)?.[0] || "").toLowerCase()),
      );
      const additions = emails.filter((item) => !existing.has(item.toLowerCase()));
      return [current.trimEnd(), ...additions].filter(Boolean).join("\n");
    });
    setSettingsOpen(false);
    setBatchOpen(true);
    toast.info({ title: `已导入 ${emails.length} 个账号到批量添加列表` });
  }

  async function loadSub2ApiOptions(settings = sub2apiSettingsDraft) {
    setSub2apiGroupsLoading(true);
    try {
      const data = await apiFetch(token, "/api/sub2api/options", {
        method: "POST",
        body: JSON.stringify({ config: settings }),
      });
      setSub2apiGroups(Array.isArray(data.groups) ? data.groups : []);
      setSub2apiProxies(Array.isArray(data.proxies) ? data.proxies : []);
      setSub2apiLoadedConfig({ baseUrl: settings.baseUrl, adminApiKey: settings.adminApiKey });
      toast.success({ title: `已读取 ${Array.isArray(data.groups) ? data.groups.length : 0} 个可用号池` });
    } catch (requestError) {
      setSub2apiGroups([]);
      setSub2apiProxies([]);
      setSub2apiLoadedConfig(null);
      notifyError(requestError.message, "读取 Sub2API 配置失败");
    } finally {
      setSub2apiGroupsLoading(false);
    }
  }

  async function saveSub2ApiSettings(event) {
    event.preventDefault();
    const baseUrl = String(sub2apiSettingsDraft.baseUrl || "").trim();
    const adminApiKey = String(sub2apiSettingsDraft.adminApiKey || "").trim();
    if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
      toast.warning({ title: "请输入 http:// 或 https:// 开头的 Sub2API 后端地址" });
      return;
    }
    if (!adminApiKey) {
      toast.warning({ title: "请输入 Sub2API 管理员 API Key" });
      return;
    }
    const nextSettings = {
      ...readSub2ApiSettings(sub2apiSettingsDraft),
      baseUrl: baseUrl.replace(/\/+$/, ""),
      adminApiKey,
    };
    setSub2apiSettingsSaving(true);
    try {
      const monitor = await apiFetch(token, "/api/sub2api/monitor", {
        method: "POST",
        body: JSON.stringify({ enabled: nextSettings.monitorEnabled, config: nextSettings }),
      });
      setSub2apiSettings(nextSettings);
      setSub2apiMonitorStatus(monitor);
      setSettingsOpen(false);
      toast.success({ title: "Sub2API 配置已保存" });
    } catch (requestError) {
      notifyError(requestError.message, "保存 Sub2API 配置失败");
    } finally {
      setSub2apiSettingsSaving(false);
    }
  }

  async function checkSub2ApiMonitorNow() {
    if (!sub2apiMonitorStatus.enabled || sub2apiMonitorChecking) return;
    setSub2apiMonitorChecking(true);
    try {
      const data = await apiFetch(token, "/api/sub2api/monitor/check", { method: "POST" });
      setSub2apiMonitorStatus(data);
      toast.info({ title: "号池巡检完成", description: formatMonitorResult(data.result) });
    } catch (requestError) {
      notifyError(requestError.message, "号池巡检失败");
    } finally {
      setSub2apiMonitorChecking(false);
    }
  }

  function setSub2ApiGroupChecked(groupId, checked) {
    setSub2apiSettingsDraft((current) => {
      const selected = new Set(current.groupIds);
      if (checked) selected.add(String(groupId));
      else selected.delete(String(groupId));
      return { ...current, groupIds: [...selected] };
    });
  }

  async function saveMailRequestSettings(event) {
    event.preventDefault();
    let config;
    try {
      config = buildMailRequestConfig(mailRequestSettingsDraft);
    } catch (requestError) {
      toast.warning({ title: "邮件 API 配置无效", description: requestError.message });
      return;
    }
    setMailRequestSettingsSaving(true);
    try {
      await apiFetch(token, "/api/mail-request-config", {
        method: "POST",
        body: JSON.stringify({ config }),
      });
      setMailRequestSettings(normalizeMailRequestSettings(mailRequestSettingsDraft));
      setSettingsOpen(false);
      toast.success({ title: "邮件 API 配置已保存" });
    } catch (requestError) {
      notifyError(requestError.message, "保存邮件 API 配置失败");
    } finally {
      setMailRequestSettingsSaving(false);
    }
  }

  async function loadSmsNumberOptions(settings = smsSettingsDraft) {
    const resolved = resolveSmsProvider(smsProviderDefinitions, settings);
    if (!resolved.definition?.optionsEndpoint) return;
    if (!String(resolved.config.apiKey || "").trim()) {
      toast.warning({ title: "请先填写接码平台 API Key" });
      return;
    }
    setSmsOptionsLoading(true);
    try {
      const data = await apiFetch(token, resolved.definition.optionsEndpoint, {
        method: "POST",
        body: JSON.stringify({ config: resolved.config }),
      });
      const options = Array.isArray(data.options) ? data.options : [];
      setSmsNumberOptions(options);
      const current = resolved.config.maxPrice
        ? options.find((option) => option.country === resolved.config.country) || options[0]
        : options[0];
      if (!current) throw new Error("当前没有可购买的国家号码");
      updateSmsProviderConfig(resolved.id, {
        country: current.country,
        maxPrice: String(current.price),
        countryLabel: formatSmsCountryName(current),
      });
      toast.success({ title: `已获取 ${options.length} 个国家实时报价` });
    } catch (requestError) {
      setSmsNumberOptions([]);
      notifyError(requestError.message, "查询接码价格失败");
    } finally {
      setSmsOptionsLoading(false);
    }
  }

  function updateSmsProviderConfig(providerId, values) {
    setSmsSettingsDraft((current) => ({
      ...current,
      configs: {
        ...(current.configs || {}),
        [providerId]: {
          ...(current.configs?.[providerId] || {}),
          ...values,
        },
      },
    }));
  }

  function saveSmsSettings(event) {
    event.preventDefault();
    const resolved = resolveSmsProvider(smsProviderDefinitions, smsSettingsDraft);
    if (!resolved.definition) {
      toast.warning({ title: "请选择接码平台" });
      return;
    }
    const missing = resolved.definition.fields.find(
      (field) => field.required !== false && !String(resolved.config[field.key] || "").trim(),
    );
    if (missing) {
      toast.warning({ title: `请填写${missing.label}` });
      return;
    }
    if (resolved.id === "custom") {
      const customEntries = inspectCustomSmsEntries(resolved.config.entries);
      if (customEntries.error) {
        toast.warning({ title: "自定义号码池格式错误", description: customEntries.error });
        return;
      }
    }
    setSmsSettings(withSmsProviderDefaults(smsProviderDefinitions, smsSettingsDraft));
    setSettingsOpen(false);
    toast.success({ title: "接码配置已保存" });
  }

  async function uploadSelected(ids) {
    if (!sub2apiSettings.baseUrl || !sub2apiSettings.adminApiKey) {
      openSettings("sub2api");
      toast.warning({ title: "请先配置 Sub2API 地址与管理员 API Key" });
      return;
    }
    if (batchAction) return;
    setBatchAction("upload");
    try {
      const data = await apiFetch(token, "/api/sub2api/upload", {
        method: "POST",
        body: JSON.stringify({ ids, config: sub2apiSettings }),
      });
      const created = Number(data.created || 0);
      const updated = Number(data.updated || 0);
      const failed = Number(data.failed || 0);
      const parts = [];
      if (created) parts.push(`新建 ${created} 条`);
      if (updated) parts.push(`覆盖更新 ${updated} 条`);
      if (!created && !updated) parts.push("新建 0 条");
      if (failed) parts.push(`失败 ${failed} 条${data.errors?.[0]?.error ? `（${data.errors[0].error}）` : ""}`);
      if (data.skipped) parts.push(`跳过未完成 ${data.skipped} 条`);
      const warningText = data.warnings?.[0]?.error || "";
      const description = [parts.join("，"), warningText].filter(Boolean).join("；");
      if (failed > 0 || warningText) {
        toast.warning({ title: "Sub2API 上传完成（含提示）", description });
      } else {
        toast.success({ title: "Sub2API 上传完成", description });
      }
      setSelectedJobIds(new Set());
    } catch (requestError) {
      notifyError(requestError.message, "上传到 Sub2API 失败");
    } finally {
      setBatchAction("");
    }
  }

  async function createJob(event) {
    event.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    try {
      const data = await apiFetch(token, "/api/jobs", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), proxyUrl: accountProxyUrl.trim() }),
      });
      setPage(1);
      if (page === 1) setJobs((current) => mergeJobs([data.job], current).slice(0, pageSize));
      setEmail("");
      toast.success({ title: "已创建授权任务", description: data.job.email });
    } catch (requestError) {
      notifyError(requestError.message, "创建任务失败");
    } finally {
      setBusy(false);
    }
  }

  async function createBatch(event) {
    event.preventDefault();
    if (!batchText.trim() || batchBusy) return;
    setBatchBusy(true);
    try {
      const data = await apiFetch(token, "/api/jobs/batch", {
        method: "POST",
        body: JSON.stringify({ text: batchText, proxyUrl: accountProxyUrl.trim() }),
      });
      setPage(1);
      if (page === 1) setJobs((current) => mergeJobs(data.jobs, current).slice(0, pageSize));
      setBatchText("");
      setBatchOpen(false);
      toast.success({ title: `已批量创建 ${data.jobs?.length || 0} 条任务` });
    } catch (requestError) {
      notifyError(requestError.message, "批量添加失败");
    } finally {
      setBatchBusy(false);
    }
  }

  function applyEmailFilter(event) {
    event.preventDefault();
    try {
      const emails = parseEmailFilter(filterText);
      setEmailFilter(emails);
      setSelectedJobIds(new Set());
      setExpandedJobId(null);
      setPage(1);
      setFilterOpen(false);
      toast.info({ title: `已应用 ${emails.length} 个邮箱精确筛选` });
    } catch (filterParseError) {
      toast.warning({ title: "筛选邮箱格式有误", description: filterParseError.message });
    }
  }

  function clearEmailFilter() {
    setEmailFilter([]);
    setFilterText("");
    setSelectedJobIds(new Set());
    setExpandedJobId(null);
    setPage(1);
    toast.info({ title: "已清除邮箱精确筛选" });
  }

  function toggleJobSelection(jobId) {
    setSelectedJobIds((current) => {
      const next = new Set(current);
      if (next.has(jobId)) next.delete(jobId);
      else next.add(jobId);
      return next;
    });
  }

  function toggleAllOnPage() {
    setSelectedJobIds((current) => {
      const next = new Set(current);
      pageJobIds.forEach((id) => {
        if (allPageSelected) next.delete(id);
        else next.add(id);
      });
      return next;
    });
  }

  async function downloadSelected() {
    if (!canDownloadSelected || batchAction) return;
    setBatchAction("download");
    try {
      const response = await fetch("/api/jobs/download-batch", {
        method: "POST",
        headers: { "content-type": "application/json", "x-console-token": token },
        body: JSON.stringify({ ids: [...selectedJobIds] }),
      });
      if (!response.ok) throw new Error((await response.json()).error || "批量下载失败");
      await saveDownloadResponse(
        response,
        `sub2api-import-oauth-${downloadableSelectedCount}-accounts-${localTimestamp()}.json`,
      );
      toast.success({ title: `已下载 ${downloadableSelectedCount} 个账号的授权文件` });
    } catch (requestError) {
      notifyError(requestError.message, "批量下载失败");
    } finally {
      setBatchAction("");
    }
  }

  async function reauthorizeSelected() {
    if (!canReauthorizeSelected || batchAction) return;
    setBatchAction("reauthorize");
    try {
      await apiFetch(token, "/api/jobs/reauthorize-batch", {
        method: "POST",
        body: JSON.stringify({ ids: [...selectedJobIds], proxyUrl: accountProxyUrl.trim() }),
      });
      setSelectedJobIds(new Set());
      toast.info({ title: "已触发批量重新授权" });
    } catch (requestError) {
      notifyError(requestError.message, "批量重新授权失败");
    } finally {
      setBatchAction("");
    }
  }

  async function forceReloginSelected() {
    if (!canForceReloginSelected || batchAction) return;
    const skipped = selectedJobIds.size - forceReloginSelectedCount;
    const message = `确定让选中的 ${forceReloginSelectedCount} 个账号跳过刷新令牌，重新登录并授权吗？${skipped ? `另有 ${skipped} 个进行中账号将自动跳过。` : ""}`;
    if (!window.confirm(message)) return;
    setBatchAction("relogin");
    try {
      const data = await apiFetch(token, "/api/jobs/relogin-batch", {
        method: "POST",
        body: JSON.stringify({ ids: [...selectedJobIds], proxyUrl: accountProxyUrl.trim() }),
      });
      const summary = `已开始重新登录并授权 ${data.started} 个账号${data.skipped ? `，跳过 ${data.skipped} 个` : ""}`;
      toast.info({ title: summary });
      setSelectedJobIds(new Set());
    } catch (requestError) {
      notifyError(requestError.message, "批量重新登录失败");
    } finally {
      setBatchAction("");
    }
  }

  async function exportSelectedSource() {
    if (!selectedJobIds.size || batchAction) return;
    setBatchAction("source");
    try {
      const response = await fetch("/api/jobs/export-source", {
        method: "POST",
        headers: { "content-type": "application/json", "x-console-token": token },
        body: JSON.stringify({ ids: [...selectedJobIds] }),
      });
      if (!response.ok) throw new Error((await response.json()).error || "原始信息导出失败");
      await saveDownloadResponse(
        response,
        `chatgpt-account-source-${selectedJobIds.size}-accounts-${localTimestamp()}.txt`,
      );
      toast.success({ title: `已导出 ${selectedJobIds.size} 条原始账号信息` });
    } catch (requestError) {
      notifyError(requestError.message, "导出原始信息失败");
    } finally {
      setBatchAction("");
    }
  }

  async function deleteSelected() {
    if (!selectedJobIds.size || batchAction) return;
    if (!window.confirm(`确定删除选中的 ${selectedJobIds.size} 条任务吗？对应的本地授权文件也会被删除。`)) return;
    setBatchAction("delete");
    try {
      await apiFetch(token, "/api/jobs/delete-batch", {
        method: "POST",
        body: JSON.stringify({ ids: [...selectedJobIds] }),
      });
      setJobs((current) => current.filter((job) => !selectedJobIds.has(job.id)));
      setSelectedJobIds(new Set());
      toast.success({ title: "已删除选中任务" });
    } catch (requestError) {
      notifyError(requestError.message, "删除任务失败");
    } finally {
      setBatchAction("");
    }
  }

  async function cancelAllRunningJobs() {
    const runningCount = (stats.active || 0) + (stats.queued || 0);
    if (!runningCount || batchAction) return;
    if (!window.confirm(`确定停止全部 ${runningCount} 条进行中和排队任务吗？`)) return;
    setBatchAction("cancel-all");
    try {
      await apiFetch(token, "/api/jobs/cancel-all", { method: "POST" });
      setSelectedJobIds(new Set());
      toast.info({ title: "已停止全部运行中任务" });
    } catch (requestError) {
      notifyError(requestError.message, "停止任务失败");
    } finally {
      setBatchAction("");
    }
  }

  const sub2apiReady = Boolean(sub2apiSettings.baseUrl && sub2apiSettings.adminApiKey);
  const proxyReady = Boolean(accountProxyUrl.trim());
  const runningCount = (stats.active || 0) + (stats.queued || 0);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1360px] flex-col gap-4 px-4 py-4 sm:px-6">
      {/* Liquid Glass Top Navigation Bar */}
      <Card
        glass="regular"
        size="sm"
        className="rounded-2xl px-4 py-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-foreground">
                ChatGPT 账号授权控制台
              </h1>
              <p className="text-xs text-muted-foreground">本地协议登录 · Sub2API 同步</p>
            </div>
          </div>

          {/* Stats + Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-border/70 bg-background/60 px-2.5 py-1.5 text-xs">
              <Badge variant="info" size="sm" dot>
                进行中 {stats.active}
              </Badge>
              <Badge variant="secondary" size="sm" dot>
                排队 {stats.queued || 0}
              </Badge>
              <Badge variant="success" size="sm" dot>
                已完成 {stats.completed}
              </Badge>
            </div>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={toggleDarkMode}
                    aria-label={darkMode ? "切换到浅色模式" : "切换到深色模式"}
                  />
                }
              >
                {darkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </TooltipTrigger>
              <TooltipContent>{darkMode ? "切换浅色模式" : "切换深色模式"}</TooltipContent>
            </Tooltip>

            <Button type="button" variant="outline" size="sm" onClick={() => openSettings("sub2api")} disabled={!token}>
              <Settings2 className="size-4" />
              配置
            </Button>
          </div>
        </div>
      </Card>

      {/* Streamlined Compact Config Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => openSettings("sub2api")}
          disabled={!token}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl border border-border/80 bg-card/80 px-3 py-1.5 text-xs transition-colors hover:bg-muted/70 disabled:opacity-50",
          )}
        >
          <Send className="size-3.5 text-primary" />
          <span className="font-medium text-foreground">Sub2API</span>
          <Badge variant={sub2apiReady ? "success" : "warning"} size="sm" dot>
            {sub2apiReady
              ? `${sub2apiSettings.groupIds.length ? `${sub2apiSettings.groupIds.length} 号池` : "默认号池"}`
              : "未配置"}
          </Badge>
          {features.sub2apiMonitor && sub2apiMonitorStatus.enabled && (
            <Badge variant="info" size="sm">
              {sub2apiMonitorStatus.running
                ? "巡检中"
                : `监控开${sub2apiMonitorStatus.lastCheckAt ? ` · ${formatRelativeMonitorTime(sub2apiMonitorStatus.lastCheckAt)}` : ""}`}
            </Badge>
          )}
        </button>

        {features.sub2apiMonitor && sub2apiMonitorStatus.enabled && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={checkSub2ApiMonitorNow}
                  loading={sub2apiMonitorChecking || sub2apiMonitorStatus.running}
                  aria-label="立即巡检 Sub2API 号池"
                />
              }
            >
              <RefreshCw className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent>立即巡检 Sub2API 异常账号</TooltipContent>
          </Tooltip>
        )}

        <button
          type="button"
          onClick={() => openSettings("proxy-sms")}
          disabled={!token}
          className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-card/80 px-3 py-1.5 text-xs transition-colors hover:bg-muted/70 disabled:opacity-50"
        >
          <Globe2 className="size-3.5 text-muted-foreground" />
          <span className="font-medium text-foreground">代理</span>
          <Badge variant={proxyReady ? "success" : "secondary"} size="sm" dot>
            {proxyReady ? "已启用" : "本机直连"}
          </Badge>
        </button>

        <button
          type="button"
          onClick={() => openSettings("proxy-sms")}
          disabled={!token}
          className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-card/80 px-3 py-1.5 text-xs transition-colors hover:bg-muted/70 disabled:opacity-50"
        >
          <PhoneIncoming className="size-3.5 text-muted-foreground" />
          <span className="font-medium text-foreground">接码</span>
          <Badge variant={activeSmsProvider.ready ? "success" : "secondary"} size="sm">
            {activeSmsProvider.ready
              ? `${activeSmsProvider.name}${activeSmsProvider.summary ? ` · ${activeSmsProvider.summary}` : ""}`
              : "未配置"}
          </Badge>
        </button>

        <button
          type="button"
          onClick={() => openSettings("mail")}
          disabled={!token}
          className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-card/80 px-3 py-1.5 text-xs transition-colors hover:bg-muted/70 disabled:opacity-50"
        >
          <Mail className="size-3.5 text-muted-foreground" />
          <span className="font-medium text-foreground">邮件</span>
          <Badge variant="outline" size="sm">
            {formatMailRequestSummary(mailRequestSettings)}
          </Badge>
        </button>
      </div>

      {/* Workspace Controls: Search / Filter / Create */}
      <Card glass="regular" size="sm" className="gap-3 rounded-2xl p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Search & Filter */}
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="w-full sm:w-64">
              <Input
                type="search"
                value={taskEmailDraft}
                onChange={(event) => setTaskEmailDraft(event.target.value)}
                placeholder="按邮箱模糊搜索任务..."
                aria-label="按邮箱查询授权任务"
                startAddon={<Search className="size-4 text-muted-foreground" />}
                clearable
                onClear={() => setTaskEmailDraft("")}
              />
            </div>

            <Button
              type="button"
              variant={emailFilter.length ? "secondary" : "outline"}
              size="sm"
              onClick={() => {
                setFilterText(emailFilter.join("\n"));
                setFilterOpen(true);
              }}
              disabled={!token}
            >
              <Filter className="size-3.5" />
              {emailFilter.length ? `精确筛选 (${emailFilter.length})` : "批量筛选"}
            </Button>

            {emailFilter.length > 0 && (
              <Badge variant="info" closable onClose={clearEmailFilter}>
                已筛 {emailFilter.length} 邮箱
              </Badge>
            )}

            <span className="text-xs text-muted-foreground">
              {emailFilter.length || taskEmailQuery
                ? `匹配 ${pagination.total} / ${pagination.totalAll ?? pagination.total} 条`
                : `共 ${pagination.total} 条任务`}
            </span>
          </div>

          {/* Right: Add Task */}
          <form className="flex flex-wrap items-center gap-2" onSubmit={createJob}>
            <div className="w-full sm:w-60">
              <Input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="输入单个邮箱快速添加"
                autoComplete="email"
                aria-label="邮箱地址"
                startAddon={<Mail className="size-4 text-muted-foreground" />}
                clearable
                onClear={() => setEmail("")}
                required
              />
            </div>
            <Button type="submit" size="sm" loading={busy} loadingText="添加中" disabled={!token}>
              <Plus className="size-4" />
              添加
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setBatchOpen(true)}
              disabled={!token}
            >
              <ListPlus className="size-4" />
              批量添加
            </Button>
          </form>
        </div>

        {/* Bulk Actions Bar */}
        {features.bulkActions && (jobs.length > 0 || runningCount > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>
                已选 <strong className="text-foreground">{selectedJobIds.size}</strong> 条
                {downloadableSelectedCount > 0 && `（可导出 ${downloadableSelectedCount}）`}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={toggleAllOnPage}
                disabled={allPageSelected || !pageJobIds.length}
              >
                全选本页
              </Button>
              {selectedJobIds.size > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setSelectedJobIds(new Set())}
                >
                  清除选择
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {features.cancelAll && runningCount > 0 && (
                <Button
                  type="button"
                  variant="destructive"
                  size="xs"
                  onClick={cancelAllRunningJobs}
                  loading={batchAction === "cancel-all"}
                  disabled={Boolean(batchAction) && batchAction !== "cancel-all"}
                >
                  <Ban className="size-3.5" />
                  停止全部 ({runningCount})
                </Button>
              )}

              {features.sub2apiUpload && (
                <Button
                  type="button"
                  size="xs"
                  onClick={() => uploadSelected([...selectedJobIds])}
                  loading={batchAction === "upload"}
                  disabled={!canUploadSelected || (Boolean(batchAction) && batchAction !== "upload")}
                >
                  <Send className="size-3.5" />
                  上传 Sub2API
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={downloadSelected}
                loading={batchAction === "download"}
                disabled={!canDownloadSelected || (Boolean(batchAction) && batchAction !== "download")}
              >
                <Download className="size-3.5" />
                下载 JSON
              </Button>

              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={reauthorizeSelected}
                loading={batchAction === "reauthorize"}
                disabled={!canReauthorizeSelected || (Boolean(batchAction) && batchAction !== "reauthorize")}
              >
                <RefreshCw className="size-3.5" />
                重新授权
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={!selectedJobIds.size || Boolean(batchAction)}
                    />
                  }
                >
                  更多批量
                  <ChevronDown className="size-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" glass="regular">
                  {features.forceRelogin && (
                    <DropdownMenuItem
                      disabled={!canForceReloginSelected}
                      onClick={forceReloginSelected}
                    >
                      <LogIn className="size-3.5" />
                      批量重新登录并授权
                    </DropdownMenuItem>
                  )}
                  {features.sourceExport && (
                    <DropdownMenuItem
                      disabled={!selectedJobIds.size}
                      onClick={exportSelectedSource}
                    >
                      <FileText className="size-3.5" />
                      导出原始账号信息
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={!selectedJobIds.size}
                    onClick={deleteSelected}
                  >
                    <Trash2 className="size-3.5" />
                    批量删除选中 ({selectedJobIds.size})
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        )}
      </Card>

      {/* Virtualized Task List */}
      <VirtualJobList
        jobs={jobs}
        token={token}
        filtered={emailFilter.length > 0 || Boolean(taskEmailQuery)}
        expandedJobId={expandedJobId}
        onToggleLogs={(jobId) => setExpandedJobId((current) => (current === jobId ? null : jobId))}
        onError={(message) => notifyError(message)}
        selectedJobIds={selectedJobIds}
        onToggleJobSelection={toggleJobSelection}
        allPageSelected={allPageSelected}
        somePageSelected={somePageSelected}
        onToggleAllOnPage={toggleAllOnPage}
        selectionSupported={Boolean(features.bulkActions)}
        smsProviderAvailable={smsProviderDefinitions.length > 0}
        smsProvider={activeSmsProvider}
        onUploadSingle={(jobId) => uploadSelected([jobId])}
        sub2apiUploadAvailable={Boolean(features.sub2apiUpload && sub2apiReady)}
        totpSetupAvailable={Boolean(features.totpSetup)}
        passwordAddAvailable={Boolean(features.passwordAdd)}
        forceReloginAvailable={Boolean(features.forceRelogin)}
        accountProxyUrl={accountProxyUrl}
        onEditAccount={setEditingJob}
      />

      {/* Footer Pagination & Page Size */}
      {features.pagination && pagination.total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span>每页渲染（虚拟滚动）</span>
            <NativeSelect
              size="sm"
              aria-label="每页显示条数"
              value={String(pageSize)}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
            >
              <NativeSelectOption value="50">50 条</NativeSelectOption>
              <NativeSelectOption value="100">100 条</NativeSelectOption>
              <NativeSelectOption value="200">200 条</NativeSelectOption>
              <NativeSelectOption value="500">500 条</NativeSelectOption>
            </NativeSelect>
          </div>

          {pagination.totalPages > 1 && (
            <nav className="flex items-center gap-2" aria-label="任务分页">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1}
                aria-label="上一页"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <span>
                第 <strong className="text-foreground">{pagination.page}</strong> / {pagination.totalPages} 页
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
                disabled={page >= pagination.totalPages}
                aria-label="下一页"
              >
                <ChevronRight className="size-4" />
              </Button>
            </nav>
          )}
        </div>
      )}

      {/* Unified Settings Sheet */}
      <SettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        activeTab={settingsTab}
        onTabChange={setSettingsTab}
        token={token}
        features={features}
        sub2apiDraft={sub2apiSettingsDraft}
        setSub2apiDraft={setSub2apiSettingsDraft}
        sub2apiGroups={sub2apiGroups}
        sub2apiProxies={sub2apiProxies}
        sub2apiLoadedConfig={sub2apiLoadedConfig}
        sub2apiGroupsLoading={sub2apiGroupsLoading}
        sub2apiSaving={sub2apiSettingsSaving}
        sub2apiMonitorStatus={sub2apiMonitorStatus}
        sub2apiMonitorChecking={sub2apiMonitorChecking}
        onLoadSub2ApiOptions={loadSub2ApiOptions}
        onSaveSub2Api={saveSub2ApiSettings}
        onCheckMonitorNow={checkSub2ApiMonitorNow}
        onSetSub2ApiGroupChecked={setSub2ApiGroupChecked}
        onAddSub2ApiAccountsToBatch={addSub2ApiAccountsToBatch}
        accountProxyUrl={accountProxyUrl}
        setAccountProxyUrl={setAccountProxyUrl}
        smsProviderDefinitions={smsProviderDefinitions}
        draftSmsProvider={draftSmsProvider}
        setSmsSettingsDraft={setSmsSettingsDraft}
        smsNumberOptions={smsNumberOptions}
        smsOptionsLoading={smsOptionsLoading}
        onLoadSmsNumberOptions={loadSmsNumberOptions}
        onUpdateSmsProviderConfig={updateSmsProviderConfig}
        onSaveSmsSettings={saveSmsSettings}
        mailDraft={mailRequestSettingsDraft}
        setMailDraft={setMailRequestSettingsDraft}
        mailSaving={mailRequestSettingsSaving}
        onSaveMailSettings={saveMailRequestSettings}
      />

      {/* Edit Single Account Dialog */}
      <EditAccountDialog
        job={editingJob}
        token={token}
        onClose={() => setEditingJob(null)}
        onSaved={(updatedJob) => {
          if (!updatedJob) return;
          setJobs((current) => current.map((item) => (item.id === updatedJob.id ? updatedJob : item)));
        }}
      />

      {/* Batch Add Dialog */}
      <Dialog open={batchOpen} onOpenChange={(next) => { if (!batchBusy) setBatchOpen(next); }}>
        <DialogContent size="lg" glass="thick">
          <form onSubmit={createBatch} className="space-y-4">
            <DialogHeader>
              <DialogTitle>批量添加账号</DialogTitle>
              <DialogDescription>
                当前已输入 {countBatchLines(batchText)} 条（单次上限 500 条），超出并发上限后自动排队。
              </DialogDescription>
            </DialogHeader>
            <DialogBody className="space-y-2">
              <Label htmlFor="batch-input">
                {mailRequestSettings.method === "POST"
                  ? "每行：邮箱----编码请求体，或 邮箱----密码----编码请求体（顺序不限）"
                  : "每行一个账号：自动识别邮箱、密码、邮件 API 与 2FA 密钥（顺序不限）"}
              </Label>
              <Textarea
                id="batch-input"
                value={batchText}
                onChange={(event) => setBatchText(event.target.value)}
                placeholder={mailRequestSettings.method === "POST"
                  ? "a@example.com----eyJtYWlsYm94X2lkIjoiaWQtYSJ9\nb@example.com----账号密码----mailbox_id%3Did-b"
                  : "name@icloud.com----https://mail.example/messages/name\nname2@example.com|账号密码|BASE32二步验证密钥"}
                rows={8}
                autoResize
                clearable
                onClear={() => setBatchText("")}
                spellCheck={false}
                className="font-mono text-xs"
                autoFocus
              />
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBatchOpen(false)} disabled={batchBusy}>
                取消
              </Button>
              <Button
                type="submit"
                loading={batchBusy}
                loadingText="创建中"
                disabled={!batchText.trim() || countBatchLines(batchText) > 500}
              >
                <ListPlus className="size-4" />
                创建 {countBatchLines(batchText) || ""} 条任务
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Batch Exact Email Filter Dialog */}
      <Dialog open={filterOpen} onOpenChange={setFilterOpen}>
        <DialogContent size="md" glass="thick">
          <form onSubmit={applyEmailFilter} className="space-y-4">
            <DialogHeader>
              <DialogTitle>批量精确筛选账号</DialogTitle>
              <DialogDescription>
                已输入 {countBatchLines(filterText)} 个邮箱，仅展示列表中的精确匹配任务。
              </DialogDescription>
            </DialogHeader>
            <DialogBody className="space-y-2">
              <Label htmlFor="filter-input">每行一个完整邮箱地址</Label>
              <Textarea
                id="filter-input"
                value={filterText}
                onChange={(event) => setFilterText(event.target.value)}
                placeholder={"name1@icloud.com\nname2@icloud.com"}
                rows={7}
                autoResize
                clearable
                onClear={() => setFilterText("")}
                spellCheck={false}
                className="font-mono text-xs"
                autoFocus
              />
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFilterOpen(false)}>
                取消
              </Button>
              <Button
                type="submit"
                disabled={!filterText.trim() || countBatchLines(filterText) > 500}
              >
                <Filter className="size-4" />
                应用筛选
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const appRoot = globalThis.__chatgptOnboardingRoot || createRoot(document.getElementById("root"));
globalThis.__chatgptOnboardingRoot = appRoot;
appRoot.render(
  <LiquidLocaleProvider defaultLocale="zh-CN">
    <TooltipProvider>
      <App />
      <Toaster position="bottom-end" />
    </TooltipProvider>
  </LiquidLocaleProvider>,
);
