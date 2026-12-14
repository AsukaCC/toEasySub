import React, { useEffect, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  ArrowUpDown,
  Ban,
  Check,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  Copy,
  Download,
  FileText,
  KeyRound,
  LogIn,
  Mail,
  MailCheck,
  MoreHorizontal,
  Pencil,
  PhoneIncoming,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { Badge } from "@asukacc/liquid-sc/badge";
import { Button } from "@asukacc/liquid-sc/button";
import { Checkbox } from "@asukacc/liquid-sc/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@asukacc/liquid-sc/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@asukacc/liquid-sc/empty";
import { Input } from "@asukacc/liquid-sc/input";
import { Spinner } from "@asukacc/liquid-sc/spinner";
import { toast } from "@asukacc/liquid-sc/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@asukacc/liquid-sc/tooltip";
import { cn } from "@asukacc/liquid-sc/utils";
import {
  apiFetch,
  extractResponseMessage,
  formatDateTime,
  localTimestamp,
  operationLabel,
  saveDownloadResponse,
  shortId,
  smsStatusText,
} from "../lib/console-utils.js";

const GRID_COLUMNS = "grid-cols-[40px_minmax(180px,1.1fr)_100px_minmax(220px,1.45fr)_148px_168px_188px]";

const STATUS_META = {
  queued: { label: "排队中", variant: "secondary", spinning: false },
  starting: { label: "启动中", variant: "info", spinning: true },
  working: { label: "处理中", variant: "info", spinning: true },
  password: { label: "待密码", variant: "warning", spinning: false },
  mfa_otp: { label: "待 2FA", variant: "warning", spinning: false },
  totp_starting: { label: "准备 2FA", variant: "info", spinning: true },
  password_add_starting: { label: "准备密码", variant: "info", spinning: true },
  totp_setup_otp: { label: "激活 2FA", variant: "warning", spinning: false },
  email_otp: { label: "待邮箱码", variant: "warning", spinning: false },
  phone: { label: "待手机号", variant: "warning", spinning: false },
  phone_otp: { label: "待手机码", variant: "warning", spinning: false },
  finalizing: { label: "生成中", variant: "info", spinning: true },
  refreshing: { label: "刷新授权", variant: "info", spinning: true },
  completed: { label: "已完成", variant: "success", spinning: false },
  failed: { label: "失败", variant: "destructive", spinning: false },
  canceled: { label: "已取消", variant: "secondary", spinning: false },
  reauth_required: { label: "待重新授权", variant: "warning", spinning: false },
  resume_available: { label: "可继续", variant: "info", spinning: false },
};

export function VirtualJobList({
  jobs,
  token,
  filtered,
  expandedJobId,
  onToggleLogs,
  onError,
  selectedJobIds,
  onToggleJobSelection,
  allPageSelected,
  somePageSelected,
  onToggleAllOnPage,
  selectionSupported,
  smsProviderAvailable,
  smsProvider,
  onUploadSingle,
  sub2apiUploadAvailable,
  totpSetupAvailable,
  passwordAddAvailable,
  forceReloginAvailable,
  accountProxyUrl,
  onEditAccount,
  jobSort = { key: "createdAt", order: "desc" },
  onJobSort,
}) {
  const scrollParentRef = useRef(null);

  const rowVirtualizer = useVirtualizer({
    count: jobs.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: (index) => (jobs[index]?.id === expandedJobId ? 340 : 84),
    overscan: 6,
    getItemKey: (index) => jobs[index]?.id ?? index,
  });

  useEffect(() => {
    rowVirtualizer.measure();
  }, [expandedJobId, rowVirtualizer]);

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      <div className="overflow-x-auto">
        <div className="min-w-[1160px]">
          {/* Sticky Table Header */}
          <div
            className={cn(
              "grid items-center gap-3 border-b border-border bg-muted/50 px-4 py-2.5 text-xs font-medium text-muted-foreground",
              GRID_COLUMNS,
            )}
          >
            <div className="flex items-center justify-center">
              <Checkbox
                checked={allPageSelected}
                indeterminate={somePageSelected && !allPageSelected}
                onCheckedChange={onToggleAllOnPage}
                disabled={!selectionSupported || !jobs.length}
                aria-label="选择当前页全部任务"
              />
            </div>
            <div>账号与方式</div>
            <div>状态</div>
            <div>当前进度与交互</div>
            <JobSortButton label="创建时间" sortKey="createdAt" jobSort={jobSort} onJobSort={onJobSort} />
            <JobSortButton label="最近操作时间" sortKey="lastOperationAt" jobSort={jobSort} onJobSort={onJobSort} />
            <div className="text-right">操作</div>
          </div>

          {/* Virtualized Body */}
          {!jobs.length ? (
            <Empty className="border-0 py-16">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Mail className="size-5" />
                </EmptyMedia>
                <EmptyTitle>{filtered ? "没有匹配的账号任务" : "暂无授权任务"}</EmptyTitle>
                <EmptyDescription>
                  {filtered
                    ? "当前搜索关键词或邮箱筛选条件下无匹配任务，可清除筛选后查看全部。"
                    : "在上方输入单个邮箱或点击「批量添加」开始创建授权任务。"}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div
              ref={scrollParentRef}
              className="virtual-scroll-viewport relative max-h-[calc(100vh-330px)] min-h-[320px] overflow-y-auto"
            >
              <div
                style={{
                  height: `${rowVirtualizer.getTotalSize()}px`,
                  width: "100%",
                  position: "relative",
                }}
              >
                {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                  const job = jobs[virtualRow.index];
                  if (!job) return null;
                  const expanded = expandedJobId === job.id;
                  return (
                    <div
                      key={job.id}
                      data-index={virtualRow.index}
                      ref={rowVirtualizer.measureElement}
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        transform: `translateY(${virtualRow.start}px)`,
                      }}
                    >
                      <JobRow
                        job={job}
                        token={token}
                        expanded={expanded}
                        onToggleLogs={() => onToggleLogs(job.id)}
                        onError={onError}
                        selected={selectedJobIds.has(job.id)}
                        onToggleSelected={() => onToggleJobSelection(job.id)}
                        selectionSupported={selectionSupported}
                        smsProviderAvailable={smsProviderAvailable}
                        smsProvider={smsProvider}
                        onUpload={() => onUploadSingle(job.id)}
                        sub2apiUploadAvailable={sub2apiUploadAvailable}
                        totpSetupAvailable={totpSetupAvailable}
                        passwordAddAvailable={passwordAddAvailable}
                        forceReloginAvailable={forceReloginAvailable}
                        accountProxyUrl={accountProxyUrl}
                        onEditAccount={() => onEditAccount(job)}
                        striped={virtualRow.index % 2 === 1}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function JobRow({
  job,
  token,
  expanded,
  onToggleLogs,
  onError,
  selected,
  onToggleSelected,
  selectionSupported,
  smsProviderAvailable,
  smsProvider,
  onUpload,
  sub2apiUploadAvailable,
  totpSetupAvailable,
  passwordAddAvailable,
  forceReloginAvailable,
  accountProxyUrl,
  onEditAccount,
  striped,
}) {
  const [value, setValue] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => setValue(""), [job.status]);

  async function sendInput(action, submittedValue = value) {
    setSubmitting(true);
    try {
      await apiFetch(token, `/api/jobs/${job.id}/input`, {
        method: "POST",
        body: JSON.stringify({ action, value: submittedValue }),
      });
      setValue("");
    } catch (requestError) {
      onError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function runJobAction(endpoint, body, successToast) {
    setSubmitting(true);
    try {
      await apiFetch(token, `/api/jobs/${job.id}/${endpoint}`, {
        method: "POST",
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      if (successToast) toast.info({ title: successToast });
    } catch (requestError) {
      onError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function addPassword() {
    if (!window.confirm("确定为该账号生成并添加随机强密码吗？成功后会自动更新账号原始信息。")) return;
    await runJobAction("add-password", { proxyUrl: accountProxyUrl.trim() }, "已开始生成并添加密码");
  }

  async function copyTotpSecret() {
    try {
      await navigator.clipboard.writeText(job.totpSetupSecret || "");
      toast.success({ title: "已复制 2FA 密钥" });
    } catch {
      onError("无法自动复制，请手动选择 2FA 密钥");
    }
  }

  function changeNumberTitle() {
    if (job.smsCodeReceived) return "验证码已收到，不能更换号码";
    if (job.smsReplaceable && !smsProvider.ready) return "请先完成接码平台配置";
    if (job.smsReplaceable) return "取消当前号码并重新获取";
    return "当前没有可更换的接码号码，将返回重新输入";
  }

  async function changeSmsNumber() {
    if (job.smsCodeReceived) {
      onError("验证码已收到，不能更换号码");
      return;
    }
    if (!job.smsReplaceable) {
      await sendInput("change_phone", "");
      return;
    }
    if (!smsProvider.ready) {
      onError("请先完成接码平台配置");
      return;
    }
    await runJobAction("change-number", {
      providerId: smsProvider.id,
      config: smsProvider.config,
    }, "已更换手机号，正在等待新的短信");
  }

  async function requestSmsNumber() {
    if (!smsProvider.ready) return;
    await runJobAction("sms-number", {
      providerId: smsProvider.id,
      config: smsProvider.config,
    });
  }

  async function download() {
    try {
      const response = await fetch(`/api/jobs/${job.id}/download`, {
        headers: { "x-console-token": token },
      });
      if (!response.ok) throw new Error((await response.json()).error || "下载失败");
      await saveDownloadResponse(response, `${job.email}-sub2api-import-oauth-${localTimestamp()}.json`);
      toast.success({ title: "已下载授权文件", description: job.email });
    } catch (requestError) {
      onError(requestError.message);
    }
  }

  const inputConfig = getInputConfig(job.status, job.currentPhone);
  const terminal = ["completed", "failed", "canceled", "reauth_required", "resume_available"].includes(job.status);

  const hasSecondaryActions = Boolean(
    (forceReloginAvailable && job.canForceRelogin)
    || (totpSetupAvailable && job.canSetupTotp)
    || (passwordAddAvailable && job.canAddPassword)
    || !terminal,
  );

  return (
    <div
      className={cn(
        "border-b border-border/70 transition-colors",
        striped ? "bg-muted/20" : "bg-card",
        selected && "bg-primary/6",
        expanded && "bg-muted/30",
        "hover:bg-muted/35",
      )}
    >
      <div className={cn("grid items-center gap-3 px-4 py-3", GRID_COLUMNS)}>
        {/* Selection */}
        <div className="flex items-center justify-center">
          <Checkbox
            checked={selected}
            onCheckedChange={onToggleSelected}
            disabled={!selectionSupported}
            aria-label={`选择 ${job.email}`}
          />
        </div>

        {/* Account */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
              job.status === "completed"
                ? "bg-success/15 text-success"
                : job.status === "failed"
                  ? "bg-destructive/15 text-destructive"
                  : "bg-primary/12 text-primary",
            )}
          >
            {job.email.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-foreground" title={job.email}>
              {job.email}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] text-muted-foreground">{shortId(job.id)}</span>
              <LoginMethodBadge job={job} />
            </div>
          </div>
        </div>

        {/* Status */}
        <div>
          <StatusBadge status={job.status} />
        </div>

        {/* Step / Prompt & Inline Input */}
        <div className="min-w-0 space-y-1.5">
          <div className="text-xs leading-relaxed text-foreground">{job.prompt}</div>

          {job.lastError && (
            <div className="flex items-start gap-1.5 text-xs text-destructive">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span className="break-words">{extractResponseMessage(job.lastError)}</span>
            </div>
          )}
          {job.autoRepairBlocked && (
            <div className="flex items-start gap-1.5 text-xs text-destructive">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span className="break-words">
                号池监控已跳过：{extractResponseMessage(job.autoRepairBlockedReason || "账号已不可用")}
              </span>
            </div>
          )}
          {job.totpSetupError && (
            <div className="text-xs text-destructive">2FA：{extractResponseMessage(job.totpSetupError)}</div>
          )}
          {job.passwordAddError && (
            <div className="text-xs text-destructive">添加密码：{extractResponseMessage(job.passwordAddError)}</div>
          )}
          {job.mailApiError && job.status === "email_otp" && (
            <div className="text-xs text-warning">{job.mailApiError}</div>
          )}
          {job.currentPhone && ["working", "phone", "phone_otp"].includes(job.status) && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Smartphone className="size-3.5 shrink-0" />
              <span>当前手机号：</span>
              <strong className="font-mono text-foreground">{job.currentPhone}</strong>
            </div>
          )}
          {job.phoneError && (
            <div className="flex items-center gap-1.5 text-xs text-destructive">
              <CircleAlert className="size-3.5 shrink-0" />
              <span>{job.phoneError}</span>
            </div>
          )}
          {job.smsStatus && !["idle", "unavailable"].includes(job.smsStatus) && (
            <div
              className={cn(
                "flex items-center gap-1.5 text-xs",
                job.smsStatus === "error" ? "text-destructive" : "text-info",
              )}
            >
              {job.smsStatus === "error" ? (
                <CircleAlert className="size-3.5 shrink-0" />
              ) : (
                <PhoneIncoming className="size-3.5 shrink-0" />
              )}
              <span>{smsStatusText(job)}</span>
            </div>
          )}
          {job.status === "totp_setup_otp" && job.totpSetupSecret && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/50 px-2.5 py-1.5 text-xs">
              <span className="text-muted-foreground">2FA 密钥</span>
              <code className="font-mono font-semibold text-foreground">{job.totpSetupSecret}</code>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={copyTotpSecret}
                aria-label="复制 2FA 密钥"
              >
                <Copy className="size-3.5" />
              </Button>
            </div>
          )}

          {inputConfig && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <div className="min-w-[180px] flex-1 max-w-[260px]">
                <Input
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && value && !submitting) sendInput(inputConfig.action);
                  }}
                  inputMode={inputConfig.inputMode}
                  type={inputConfig.type || "text"}
                  placeholder={inputConfig.placeholder}
                  aria-label={inputConfig.placeholder}
                  autoComplete={inputConfig.autoComplete || "one-time-code"}
                  startAddon={inputConfig.icon}
                  className="h-8 text-xs"
                />
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => sendInput(inputConfig.action)}
                loading={submitting}
                disabled={!value}
                title={inputConfig.submitLabel}
              >
                <Send className="size-3.5" />
                提交
              </Button>
              {job.status === "email_otp" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => sendInput("resend_email", "")}
                  disabled={submitting}
                >
                  <RefreshCw className="size-3" />
                  重发
                </Button>
              )}
              {job.status === "phone_otp" && (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => sendInput("resend_phone", "")}
                    disabled={submitting}
                  >
                    <RefreshCw className="size-3" />
                    重发
                  </Button>
                  <span title={changeNumberTitle()}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={changeSmsNumber}
                      loading={submitting || job.smsStatus === "requesting"}
                      disabled={job.smsCodeReceived || (job.smsReplaceable && !smsProvider.ready)}
                    >
                      <RotateCcw className="size-3" />
                      换号
                    </Button>
                  </span>
                </>
              )}
              {job.status === "phone" && smsProviderAvailable && (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={requestSmsNumber}
                  loading={submitting || job.smsStatus === "requesting"}
                  disabled={!smsProvider.ready}
                  title={smsProvider.ready ? `使用 ${smsProvider.name} 取号` : "请先完成接码平台配置"}
                >
                  <PhoneIncoming className="size-3.5" />
                  {smsProvider.name || "平台"}取号
                </Button>
              )}
            </div>
          )}
        </div>

        <time
          className="block truncate font-mono text-xs text-foreground"
          dateTime={job.createdAt}
          title={`账号创建时间：${formatDateTime(job.createdAt)}`}
        >
          {formatDateTime(job.createdAt)}
        </time>
        <div className="min-w-0 space-y-0.5 text-xs">
          <time
            className="block truncate font-mono text-foreground"
            dateTime={job.lastOperationAt || job.createdAt}
            title={`${operationLabel(job.lastOperationType)}：${formatDateTime(job.lastOperationAt || job.createdAt)}`}
          >
            {formatDateTime(job.lastOperationAt || job.createdAt)}
          </time>
          <span className="block truncate text-[11px] text-muted-foreground">
            {operationLabel(job.lastOperationType)}
          </span>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-1">
          {job.canDownload && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button type="button" variant="outline" size="icon-sm" onClick={download} aria-label="下载授权 JSON" />
                }
              >
                <Download className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent>下载授权 JSON</TooltipContent>
            </Tooltip>
          )}

          {job.canDownload && sub2apiUploadAvailable && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={onUpload}
                    disabled={submitting}
                  />
                }
              >
                <Send className="size-3" />
                上传
              </TooltipTrigger>
              <TooltipContent>上传到已配置的 Sub2API 号池</TooltipContent>
            </Tooltip>
          )}

          {job.canRegenerate && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => runJobAction("regenerate", { proxyUrl: accountProxyUrl.trim() })}
                    loading={submitting}
                  />
                }
              >
                <RefreshCw className="size-3" />
                重授
              </TooltipTrigger>
              <TooltipContent>重新授权（优先使用刷新令牌，失效后自动重登）</TooltipContent>
            </Tooltip>
          )}

          {job.canRetry && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => runJobAction("retry", { proxyUrl: accountProxyUrl.trim() })}
              loading={submitting}
            >
              <RefreshCw className="size-3" />
              {job.securityCheckRequired ? "重试" : job.canResume ? "继续" : "重授"}
            </Button>
          )}

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={onEditAccount}
                  disabled={submitting}
                  aria-label="修改账号、密码与 2FA"
                />
              }
            >
              <Pencil className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent>修改账号 / 密码 / 2FA</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant={expanded ? "secondary" : "ghost"}
                  size="icon-sm"
                  onClick={onToggleLogs}
                  aria-label={expanded ? "收起日志" : "查看日志"}
                />
              }
            >
              {expanded ? <ChevronUp className="size-3.5" /> : <FileText className="size-3.5" />}
            </TooltipTrigger>
            <TooltipContent>{expanded ? "收起协议日志" : "展开协议日志"}</TooltipContent>
          </Tooltip>

          {hasSecondaryActions && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={submitting}
                    aria-label="更多操作"
                  />
                }
              >
                <MoreHorizontal className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" glass="regular">
                {forceReloginAvailable && job.canForceRelogin && (
                  <DropdownMenuItem
                    onClick={() => runJobAction("relogin", { proxyUrl: accountProxyUrl.trim() })}
                  >
                    <LogIn className="size-3.5" />
                    重新登录并授权
                  </DropdownMenuItem>
                )}
                {totpSetupAvailable && job.canSetupTotp && (
                  <DropdownMenuItem
                    onClick={() => runJobAction("setup-2fa", { proxyUrl: accountProxyUrl.trim() })}
                  >
                    <ShieldCheck className="size-3.5" />
                    设置 2FA
                  </DropdownMenuItem>
                )}
                {passwordAddAvailable && job.canAddPassword && (
                  <DropdownMenuItem onClick={addPassword}>
                    <KeyRound className="size-3.5" />
                    添加随机强密码
                  </DropdownMenuItem>
                )}
                {!terminal && (
                  <>
                    {(forceReloginAvailable && job.canForceRelogin)
                      || (totpSetupAvailable && job.canSetupTotp)
                      || (passwordAddAvailable && job.canAddPassword) ? <DropdownMenuSeparator /> : null}
                    <DropdownMenuItem variant="destructive" onClick={() => runJobAction("cancel")}>
                      <Ban className="size-3.5" />
                      取消任务
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {expanded && (
        <div className="border-t border-border/60 bg-background/80 px-4 py-3">
          <JobLogs token={token} jobId={job.id} />
        </div>
      )}
    </div>
  );
}

function JobLogs({ token, jobId }) {
  const [logs, setLogs] = useState("正在读取协议日志...");

  useEffect(() => {
    let stopped = false;
    const load = async () => {
      try {
        const data = await apiFetch(token, `/api/jobs/${jobId}/logs`);
        if (!stopped) setLogs(data.logs || "暂无日志");
      } catch (error) {
        if (!stopped) setLogs(`日志读取失败：${error.message}`);
      }
    };
    load();
    const timer = window.setInterval(load, 1_200);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [jobId, token]);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <FileText className="size-3.5" />
          协议执行日志
        </span>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(logs);
              toast.success({ title: "已复制日志" });
            } catch {
              toast.error({ title: "复制失败" });
            }
          }}
        >
          <Copy className="size-3" />
          复制日志
        </Button>
      </div>
      <pre className="virtual-scroll-viewport max-h-60 overflow-auto rounded-lg border border-border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed text-foreground whitespace-pre-wrap break-all">
        {logs}
      </pre>
    </div>
  );
}

function StatusBadge({ status }) {
  const meta = STATUS_META[status] || { label: status, variant: "outline", spinning: false };
  return (
    <Badge variant={meta.variant} size="sm" dot={!meta.spinning} className="gap-1">
      {meta.spinning && <Spinner size="xs" />}
      {meta.label}
    </Badge>
  );
}

function LoginMethodBadge({ job }) {
  if (job.loginMode === "password") {
    const methods = ["密码", job.autoEmailOtp ? "收码" : "", job.hasTotpKey ? "2FA" : ""].filter(Boolean);
    return (
      <Badge variant="outline" size="sm" className="gap-1 px-1.5 py-0 text-[10px]">
        {job.hasTotpKey ? <ShieldCheck className="size-2.5" /> : <KeyRound className="size-2.5" />}
        {methods.join("+")}
      </Badge>
    );
  }
  if (job.autoEmailOtp) {
    const isErr = ["error", "timeout"].includes(job.mailStatus);
    return (
      <Badge variant={isErr ? "destructive" : "outline"} size="sm" className="gap-1 px-1.5 py-0 text-[10px]">
        {job.hasTotpKey ? <ShieldCheck className="size-2.5" /> : <MailCheck className="size-2.5" />}
        {job.hasTotpKey ? "收码+2FA" : "自动收码"}
      </Badge>
    );
  }
  if (job.loginMode === "manual") {
    return (
      <Badge variant="secondary" size="sm" className="gap-1 px-1.5 py-0 text-[10px]">
        旧任务
      </Badge>
    );
  }
  if (!job.hasTotpKey) return null;
  return (
    <Badge variant="outline" size="sm" className="gap-1 px-1.5 py-0 text-[10px]">
      <ShieldCheck className="size-2.5" />
      邮箱+2FA
    </Badge>
  );
}

function getInputConfig(status, currentPhone) {
  if (status === "password") {
    return {
      action: "password",
      placeholder: "输入账号密码",
      submitLabel: "提交密码",
      inputMode: "text",
      type: "password",
      autoComplete: "current-password",
      icon: <KeyRound className="size-3.5 text-muted-foreground" />,
    };
  }
  if (status === "mfa_otp") {
    return {
      action: "mfa_otp",
      placeholder: "6 位 2FA 验证码",
      submitLabel: "提交 2FA 验证码",
      inputMode: "numeric",
      icon: <ShieldCheck className="size-3.5 text-muted-foreground" />,
    };
  }
  if (status === "totp_setup_otp") {
    return {
      action: "totp_setup_otp",
      placeholder: "新 2FA 的 6 位验证码",
      submitLabel: "激活新的 2FA",
      inputMode: "numeric",
      icon: <ShieldCheck className="size-3.5 text-muted-foreground" />,
    };
  }
  if (status === "email_otp") {
    return {
      action: "email_otp",
      placeholder: "6 位邮箱验证码",
      submitLabel: "提交邮箱验证码",
      inputMode: "numeric",
      icon: <Mail className="size-3.5 text-muted-foreground" />,
    };
  }
  if (status === "phone") {
    return {
      action: "phone",
      placeholder: "+60123456789",
      submitLabel: "发送手机验证码",
      inputMode: "tel",
      icon: <Smartphone className="size-3.5 text-muted-foreground" />,
    };
  }
  if (status === "phone_otp") {
    return {
      action: "phone_otp",
      placeholder: currentPhone ? `${currentPhone} 的验证码` : "手机验证码",
      submitLabel: "提交手机验证码",
      inputMode: "numeric",
      icon: <Smartphone className="size-3.5 text-muted-foreground" />,
    };
  }
  return null;
}

function JobSortButton({ label, sortKey, jobSort, onJobSort }) {
  const active = jobSort?.key === sortKey;
  const ascending = active && jobSort.order === "asc";
  const directionLabel = !active ? "未排序" : ascending ? "从旧到新" : "从新到旧";
  return (
    <button
      type="button"
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 rounded-sm text-left hover:text-foreground",
        active ? "font-semibold text-foreground" : "text-muted-foreground",
      )}
      aria-pressed={active}
      title={`按${label}排序，当前${directionLabel}。再点一次可切换方向`}
      onClick={() => onJobSort?.(sortKey)}
    >
      {label}
      {active
        ? (ascending ? <ChevronUp className="size-3.5 shrink-0" /> : <ChevronDown className="size-3.5 shrink-0" />)
        : <ArrowUpDown className="size-3.5 shrink-0 opacity-70" />}
    </button>
  );
}
