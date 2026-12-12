import React, { useState } from "react";
import {
  Check,
  ChevronDown,
  ExternalLink,
  Globe2,
  KeyRound,
  MailCheck,
  PhoneIncoming,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { Badge } from "@asukacc/liquid-sc/badge";
import { Button, buttonVariants } from "@asukacc/liquid-sc/button";
import { Checkbox } from "@asukacc/liquid-sc/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@asukacc/liquid-sc/collapsible";
import { Input } from "@asukacc/liquid-sc/input";
import { Label } from "@asukacc/liquid-sc/label";
import { NativeSelect, NativeSelectOption } from "@asukacc/liquid-sc/native-select";
import { Separator } from "@asukacc/liquid-sc/separator";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@asukacc/liquid-sc/sheet";
import { Switch } from "@asukacc/liquid-sc/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@asukacc/liquid-sc/tabs";
import { Textarea } from "@asukacc/liquid-sc/textarea";
import { cn } from "@asukacc/liquid-sc/utils";
import {
  formatMonitorResult,
  formatSmsCountryName,
  formatSmsPriceOption,
  formatSub2ApiProxy,
  SMS_PROVIDER_EXTERNAL_LINKS,
  withSmsProviderDefaults,
} from "../lib/console-utils.js";
import { Sub2ApiAccountList } from "./Sub2ApiAccountList.jsx";

export function SettingsSheet({
  open,
  onOpenChange,
  activeTab,
  onTabChange,
  token,
  features,
  // Sub2API
  sub2apiDraft,
  setSub2apiDraft,
  sub2apiGroups,
  sub2apiProxies,
  sub2apiLoadedConfig,
  sub2apiGroupsLoading,
  sub2apiSaving,
  sub2apiMonitorStatus,
  sub2apiMonitorChecking,
  onLoadSub2ApiOptions,
  onSaveSub2Api,
  onCheckMonitorNow,
  onSetSub2ApiGroupChecked,
  onAddSub2ApiAccountsToBatch,
  // Proxy & SMS
  accountProxyUrl,
  setAccountProxyUrl,
  smsProviderDefinitions,
  draftSmsProvider,
  setSmsSettingsDraft,
  smsNumberOptions,
  smsOptionsLoading,
  onLoadSmsNumberOptions,
  onUpdateSmsProviderConfig,
  onSaveSmsSettings,
  // Mail API
  mailDraft,
  setMailDraft,
  mailSaving,
  onSaveMailSettings,
}) {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const hasAdvancedSub2Api = Boolean(
    sub2apiDraft.proxyId
    || sub2apiDraft.concurrency
    || sub2apiDraft.loadFactor
    || sub2apiDraft.priority
    || sub2apiDraft.modelWhitelist.trim()
    || sub2apiDraft.codexFingerprintMode !== "session",
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" size="xl" glass="thick" className="flex flex-col p-0">
        <SheetHeader className="border-b border-border/70 px-5 py-4">
          <SheetTitle className="text-base">控制台配置</SheetTitle>
          <SheetDescription className="text-xs">
            精简整合 Sub2API、代理接码与邮件 API 配置；密钥仅存于当前浏览器（启用监控时由本机服务托管）。
          </SheetDescription>
        </SheetHeader>

        <Tabs
          value={activeTab}
          onValueChange={onTabChange}
          className="flex min-h-0 flex-1 flex-col gap-0"
        >
          <div className="border-b border-border/60 px-5 py-2.5">
            <TabsList glass className="grid w-full grid-cols-3">
              <TabsTrigger value="sub2api" className="gap-1.5 text-xs">
                <Send className="size-3.5" />
                Sub2API 与号池
              </TabsTrigger>
              <TabsTrigger value="proxy-sms" className="gap-1.5 text-xs">
                <Globe2 className="size-3.5" />
                代理与接码
              </TabsTrigger>
              <TabsTrigger value="mail" className="gap-1.5 text-xs">
                <MailCheck className="size-3.5" />
                邮件 API
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Tab 1: Sub2API */}
          <TabsContent value="sub2api" className="mt-0 flex min-h-0 flex-1 flex-col">
            <form onSubmit={onSaveSub2Api} className="flex min-h-0 flex-1 flex-col">
              <SheetBody className="virtual-scroll-viewport flex-1 space-y-4 overflow-y-auto px-5 py-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="sub2api-base-url" required>
                      后端地址
                    </Label>
                    <Input
                      id="sub2api-base-url"
                      type="url"
                      value={sub2apiDraft.baseUrl}
                      onChange={(event) => setSub2apiDraft((current) => ({ ...current, baseUrl: event.target.value }))}
                      placeholder="http://127.0.0.1:8080"
                      autoComplete="url"
                      clearable
                      onClear={() => setSub2apiDraft((current) => ({ ...current, baseUrl: "" }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sub2api-admin-key" required>
                      管理员 API Key
                    </Label>
                    <Input
                      id="sub2api-admin-key"
                      type="password"
                      value={sub2apiDraft.adminApiKey}
                      onChange={(event) => setSub2apiDraft((current) => ({ ...current, adminApiKey: event.target.value }))}
                      placeholder="输入管理员 API Key"
                      autoComplete="off"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onLoadSub2ApiOptions()}
                    loading={sub2apiGroupsLoading}
                    loadingText="读取中"
                    disabled={!token || !sub2apiDraft.baseUrl.trim() || !sub2apiDraft.adminApiKey.trim()}
                  >
                    <RotateCcw className="size-3.5" />
                    连接并读取号池
                  </Button>
                  {features.sub2apiMonitor && sub2apiMonitorStatus.enabled && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onCheckMonitorNow}
                      loading={sub2apiMonitorChecking || sub2apiMonitorStatus.running}
                      loadingText="巡检中"
                    >
                      <RefreshCw className="size-3.5" />
                      立即巡检
                    </Button>
                  )}
                </div>

                {features.sub2apiMonitor && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card/70 px-3.5 py-2.5">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                        <ShieldCheck className="size-4 text-primary" />
                        每 5 分钟自动巡检异常账号
                      </div>
                      <p className="text-xs text-muted-foreground">
                        仅自动修复上次完整登录无需人工输入密码/验证码/2FA 的任务
                      </p>
                    </div>
                    <Switch
                      checked={Boolean(sub2apiDraft.monitorEnabled)}
                      onCheckedChange={(checked) => setSub2apiDraft((current) => ({ ...current, monitorEnabled: Boolean(checked) }))}
                      aria-label="启用每 5 分钟监控异常账号"
                    />
                  </div>
                )}

                {features.sub2apiMonitor && sub2apiMonitorStatus.configured && (
                  <div
                    className={cn(
                      "rounded-xl border px-3.5 py-2.5 text-xs",
                      sub2apiMonitorStatus.lastError
                        ? "border-destructive/40 bg-destructive/8 text-destructive"
                        : "border-border bg-muted/40 text-muted-foreground",
                    )}
                  >
                    {sub2apiMonitorStatus.lastError
                      ? `上次巡检失败：${sub2apiMonitorStatus.lastError}`
                      : sub2apiMonitorStatus.lastCheckAt
                        ? formatMonitorResult(sub2apiMonitorStatus.lastResult)
                        : "已配置号池巡检，等待首次执行"}
                  </div>
                )}

                {/* 目标号池 */}
                <div className="space-y-2 rounded-xl border border-border bg-card p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">目标号池</span>
                      <Badge variant="secondary" size="sm">
                        已选 {sub2apiDraft.groupIds.length}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => setSub2apiDraft((current) => ({
                          ...current,
                          groupIds: sub2apiGroups.map((group) => String(group.id)),
                        }))}
                        disabled={!sub2apiGroups.length || sub2apiGroups.every((group) => sub2apiDraft.groupIds.includes(String(group.id)))}
                      >
                        全选
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => setSub2apiDraft((current) => ({ ...current, groupIds: [] }))}
                        disabled={!sub2apiDraft.groupIds.length}
                      >
                        清空
                      </Button>
                    </div>
                  </div>
                  {sub2apiGroups.length ? (
                    <div className="virtual-scroll-viewport grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                      {sub2apiGroups.map((group) => {
                        const groupId = String(group.id);
                        const checked = sub2apiDraft.groupIds.includes(groupId);
                        return (
                          <label
                            key={group.id}
                            className={cn(
                              "flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors",
                              checked
                                ? "border-primary/50 bg-primary/8 text-foreground"
                                : "border-border/70 bg-background hover:bg-muted/50",
                            )}
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(value) => onSetSub2ApiGroupChecked(groupId, Boolean(value))}
                            />
                            <span className="min-w-0 flex-1 truncate font-medium">{group.name}</span>
                            <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                              {groupId.length > 10 ? `${groupId.slice(0, 8)}…` : groupId}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="py-2 text-xs text-muted-foreground">
                      点击上方「连接并读取号池」拉取可用分组；留空则使用默认号池。
                    </p>
                  )}
                </div>

                {/* 号池账号虚拟列表 */}
                {sub2apiLoadedConfig && (
                  <Sub2ApiAccountList
                    token={token}
                    config={sub2apiLoadedConfig}
                    groups={sub2apiGroups}
                    onAddToTasks={onAddSub2ApiAccountsToBatch}
                  />
                )}

                {/* 精简折叠：高级上传参数 */}
                <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen} className="rounded-xl border border-border bg-card/60">
                  <CollapsibleTrigger
                    render={
                      <button
                        type="button"
                        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted/40"
                      />
                    }
                  >
                    <span className="flex items-center gap-2">
                      <SlidersHorizontal className="size-3.5 text-muted-foreground" />
                      高级上传选项（指纹、代理、并发与模型白名单）
                      {hasAdvancedSub2Api && (
                        <Badge variant="info" size="sm">
                          已自定义
                        </Badge>
                      )}
                    </span>
                    <ChevronDown
                      className={cn(
                        "size-4 text-muted-foreground transition-transform duration-200",
                        advancedOpen && "rotate-180",
                      )}
                    />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="space-y-3 border-t border-border/60 px-3.5 py-3.5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="sub2api-proxy">指定代理 IP</Label>
                        <NativeSelect
                          id="sub2api-proxy"
                          value={sub2apiDraft.proxyId}
                          onChange={(event) => setSub2apiDraft((current) => ({ ...current, proxyId: event.target.value }))}
                        >
                          <NativeSelectOption value="">使用账号原配置</NativeSelectOption>
                          {sub2apiProxies.map((proxy) => (
                            <NativeSelectOption key={proxy.id} value={String(proxy.id)}>
                              {formatSub2ApiProxy(proxy)}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="sub2api-fingerprint">Codex 指纹收敛</Label>
                        <NativeSelect
                          id="sub2api-fingerprint"
                          value={sub2apiDraft.codexFingerprintMode}
                          onChange={(event) => setSub2apiDraft((current) => ({ ...current, codexFingerprintMode: event.target.value }))}
                        >
                          <NativeSelectOption value="off">关闭（透传）</NativeSelectOption>
                          <NativeSelectOption value="device">仅设备</NativeSelectOption>
                          <NativeSelectOption value="session">设备+会话（推荐）</NativeSelectOption>
                          <NativeSelectOption value="full">完全收敛</NativeSelectOption>
                        </NativeSelect>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="space-y-1.5">
                        <Label htmlFor="sub2api-concurrency">并发数</Label>
                        <Input
                          id="sub2api-concurrency"
                          type="number"
                          min="0"
                          max="10000"
                          step="1"
                          value={sub2apiDraft.concurrency}
                          onChange={(event) => setSub2apiDraft((current) => ({ ...current, concurrency: event.target.value }))}
                          placeholder="默认"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="sub2api-load-factor">负载因子</Label>
                        <Input
                          id="sub2api-load-factor"
                          type="number"
                          min="0"
                          max="10000"
                          step="1"
                          value={sub2apiDraft.loadFactor}
                          onChange={(event) => setSub2apiDraft((current) => ({ ...current, loadFactor: event.target.value }))}
                          placeholder="默认"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="sub2api-priority">优先级</Label>
                        <Input
                          id="sub2api-priority"
                          type="number"
                          min="0"
                          max="10000"
                          step="1"
                          value={sub2apiDraft.priority}
                          onChange={(event) => setSub2apiDraft((current) => ({ ...current, priority: event.target.value }))}
                          placeholder="默认"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="sub2api-models">允许使用的模型白名单</Label>
                      <Textarea
                        id="sub2api-models"
                        value={sub2apiDraft.modelWhitelist}
                        onChange={(event) => setSub2apiDraft((current) => ({ ...current, modelWhitelist: event.target.value }))}
                        placeholder={"每行一个或逗号分隔，例如：\ngpt-5\ngpt-5-mini"}
                        rows={3}
                        autoResize
                        clearable
                        onClear={() => setSub2apiDraft((current) => ({ ...current, modelWhitelist: "" }))}
                        spellCheck={false}
                      />
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </SheetBody>

              <SheetFooter className="border-t border-border/70 px-5 py-3.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={sub2apiSaving}
                >
                  取消
                </Button>
                <Button type="submit" loading={sub2apiSaving} loadingText="保存中">
                  <Check className="size-4" />
                  保存 Sub2API 配置
                </Button>
              </SheetFooter>
            </form>
          </TabsContent>

          {/* Tab 2: Proxy & SMS */}
          <TabsContent value="proxy-sms" className="mt-0 flex min-h-0 flex-1 flex-col">
            <form onSubmit={onSaveSmsSettings} className="flex min-h-0 flex-1 flex-col">
              <SheetBody className="virtual-scroll-viewport flex-1 space-y-5 overflow-y-auto px-5 py-4">
                {/* 代理 IP */}
                <div className="space-y-2.5 rounded-xl border border-border bg-card p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Globe2 className="size-4 text-primary" />
                      <span className="text-sm font-semibold text-foreground">登录出口代理 IP</span>
                    </div>
                    <a
                      className={buttonVariants({ variant: "link", size: "xs" })}
                      href="https://invite.zooproxy.com/share/ez2v2jdb7"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      获取代理 IP
                      <ExternalLink className="size-3" />
                    </a>
                  </div>
                  <Input
                    value={accountProxyUrl}
                    onChange={(event) => setAccountProxyUrl(event.target.value)}
                    placeholder="socks5h://用户名:密码@主机:端口（留空使用本机直连）"
                    spellCheck={false}
                    clearable
                    onClear={() => setAccountProxyUrl("")}
                    aria-label="代理 IP 地址"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    实时保存。支持 http://、https://、socks5://、socks5h://；用户名含 -sid- 时按账号自动轮换会话。
                  </p>
                </div>

                <Separator label="手机接码平台" />

                {/* 接码平台 */}
                {smsProviderDefinitions.length > 0 ? (
                  <div className="space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Tabs
                        value={draftSmsProvider.id}
                        onValueChange={(providerId) => {
                          setSmsSettingsDraft((current) => withSmsProviderDefaults(smsProviderDefinitions, {
                            ...current,
                            selectedProviderId: providerId,
                          }));
                        }}
                      >
                        <TabsList>
                          {smsProviderDefinitions.map((provider) => (
                            <TabsTrigger key={provider.id} value={provider.id} className="text-xs">
                              {provider.name}
                            </TabsTrigger>
                          ))}
                        </TabsList>
                      </Tabs>
                      {SMS_PROVIDER_EXTERNAL_LINKS[draftSmsProvider.id] && (
                        <a
                          className={buttonVariants({ variant: "link", size: "xs" })}
                          href={SMS_PROVIDER_EXTERNAL_LINKS[draftSmsProvider.id].href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {SMS_PROVIDER_EXTERNAL_LINKS[draftSmsProvider.id].label}
                          <ExternalLink className="size-3" />
                        </a>
                      )}
                    </div>

                    {draftSmsProvider.definition && (
                      <div className="space-y-3 rounded-xl border border-border bg-card p-3.5">
                        <p className="text-xs text-muted-foreground">
                          {draftSmsProvider.definition.description}
                        </p>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {draftSmsProvider.definition.fields
                            .filter((field) => field.type !== "hidden")
                            .map((field) => {
                              const wide = ["price-select", "textarea"].includes(field.type);
                              return (
                                <div key={field.key} className={cn("space-y-1.5", wide && "sm:col-span-2")}>
                                  <Label required={field.required !== false}>{field.label}</Label>
                                  {field.type === "price-select" ? (
                                    <div className="flex items-center gap-2">
                                      <div className="flex-1">
                                        <NativeSelect
                                          value={draftSmsProvider.config.country || ""}
                                          onChange={(event) => {
                                            const selected = smsNumberOptions.find(
                                              (option) => option.country === event.target.value,
                                            );
                                            if (!selected) return;
                                            onUpdateSmsProviderConfig(draftSmsProvider.id, {
                                              country: selected.country,
                                              maxPrice: String(selected.price),
                                              countryLabel: formatSmsCountryName(selected),
                                            });
                                          }}
                                          disabled={!smsNumberOptions.length || smsOptionsLoading}
                                          aria-label="国家与价格"
                                        >
                                          {!smsNumberOptions.length && (
                                            <NativeSelectOption value={draftSmsProvider.config.country || ""}>
                                              {smsOptionsLoading ? "正在查询实时价格..." : "请先查询实时价格"}
                                            </NativeSelectOption>
                                          )}
                                          {smsNumberOptions.map((option) => (
                                            <NativeSelectOption key={option.country} value={option.country}>
                                              {formatSmsPriceOption(option)}
                                            </NativeSelectOption>
                                          ))}
                                        </NativeSelect>
                                      </div>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => onLoadSmsNumberOptions()}
                                        loading={smsOptionsLoading}
                                        loadingText="查询中"
                                        disabled={!draftSmsProvider.config.apiKey}
                                      >
                                        <RefreshCw className="size-3.5" />
                                        查价
                                      </Button>
                                    </div>
                                  ) : field.type === "textarea" ? (
                                    <Textarea
                                      value={draftSmsProvider.config[field.key] || ""}
                                      onChange={(event) => onUpdateSmsProviderConfig(draftSmsProvider.id, {
                                        [field.key]: event.target.value,
                                      })}
                                      placeholder={field.placeholder}
                                      rows={6}
                                      autoResize
                                      clearable
                                      onClear={() => onUpdateSmsProviderConfig(draftSmsProvider.id, { [field.key]: "" })}
                                      spellCheck={false}
                                    />
                                  ) : (
                                    <Input
                                      type={field.type || "text"}
                                      value={draftSmsProvider.config[field.key] || ""}
                                      onChange={(event) => onUpdateSmsProviderConfig(draftSmsProvider.id, {
                                        [field.key]: event.target.value,
                                      })}
                                      placeholder={field.placeholder}
                                      autoComplete="off"
                                      spellCheck={false}
                                      startAddon={field.type === "password" ? <KeyRound className="size-3.5 text-muted-foreground" /> : undefined}
                                    />
                                  )}
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-xs text-muted-foreground">
                    当前后端未启用接码平台选项。
                  </p>
                )}
              </SheetBody>

              <SheetFooter className="border-t border-border/70 px-5 py-3.5">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  关闭
                </Button>
                <Button type="submit" disabled={!draftSmsProvider.definition}>
                  <Check className="size-4" />
                  保存接码配置
                </Button>
              </SheetFooter>
            </form>
          </TabsContent>

          {/* Tab 3: Mail API */}
          <TabsContent value="mail" className="mt-0 flex min-h-0 flex-1 flex-col">
            <form onSubmit={onSaveMailSettings} className="flex min-h-0 flex-1 flex-col">
              <SheetBody className="virtual-scroll-viewport flex-1 space-y-4 overflow-y-auto px-5 py-4">
                <div className="space-y-1.5">
                  <Label>请求方式</Label>
                  <Tabs
                    value={mailDraft.method}
                    onValueChange={(method) => setMailDraft((current) => ({ ...current, method }))}
                  >
                    <TabsList>
                      <TabsTrigger value="GET" className="px-5 text-xs">GET</TabsTrigger>
                      <TabsTrigger value="POST" className="px-5 text-xs">POST</TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>

                {mailDraft.method === "POST" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="mail-post-url" required>
                      统一 POST 请求 URL
                    </Label>
                    <Input
                      id="mail-post-url"
                      type="url"
                      value={mailDraft.url}
                      onChange={(event) => setMailDraft((current) => ({ ...current, url: event.target.value }))}
                      placeholder="https://mail.example/api/messages"
                      autoComplete="off"
                      spellCheck={false}
                      clearable
                      onClear={() => setMailDraft((current) => ({ ...current, url: "" }))}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      各账号独立的编码请求体在「批量添加」时随账号行一起导入。
                    </p>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="mail-headers">请求头 JSON</Label>
                  <Textarea
                    id="mail-headers"
                    value={mailDraft.headersText}
                    onChange={(event) => setMailDraft((current) => ({ ...current, headersText: event.target.value }))}
                    placeholder={'{"Authorization":"Bearer ...","Referer":"https://mail.example/"}'}
                    rows={6}
                    autoResize
                    spellCheck={false}
                    className="font-mono text-xs"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    配置保存在当前浏览器并同步至本机服务端，不会写入任务日志。
                  </p>
                </div>
              </SheetBody>

              <SheetFooter className="border-t border-border/70 px-5 py-3.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={mailSaving}
                >
                  取消
                </Button>
                <Button type="submit" loading={mailSaving} loadingText="保存中" disabled={!token}>
                  <Check className="size-4" />
                  保存邮件配置
                </Button>
              </SheetFooter>
            </form>
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
