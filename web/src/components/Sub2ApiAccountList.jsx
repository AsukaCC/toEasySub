import React, { useEffect, useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { CheckSquare, ChevronLeft, ChevronRight, ListPlus, Mail, RefreshCw, Search, Trash2 } from "lucide-react";
import { Badge } from "@asukacc/liquid-sc/badge";
import { Button } from "@asukacc/liquid-sc/button";
import { Checkbox } from "@asukacc/liquid-sc/checkbox";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@asukacc/liquid-sc/empty";
import { Input } from "@asukacc/liquid-sc/input";
import { NativeSelect, NativeSelectOption } from "@asukacc/liquid-sc/native-select";
import { Spinner } from "@asukacc/liquid-sc/spinner";
import { toast } from "@asukacc/liquid-sc/toast";
import { cn } from "@asukacc/liquid-sc/utils";
import {
  apiFetch,
  SUB2API_ACCOUNT_PAGE_SIZE,
  SUB2API_ACCOUNT_STATUS_LABELS,
} from "../lib/console-utils.js";

const STATUS_BADGE_VARIANT = {
  active: "success",
  inactive: "secondary",
  error: "destructive",
};

export function Sub2ApiAccountList({ token, config, groups, onAddToTasks }) {
  const [selectedEmails, setSelectedEmails] = useState(() => new Set());
  const [groupId, setGroupId] = useState("");
  const [status, setStatus] = useState("");
  const [emailDraft, setEmailDraft] = useState("");
  const [emailQuery, setEmailQuery] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectingAll, setSelectingAll] = useState(false);

  const scrollParentRef = useRef(null);
  const groupNames = useMemo(
    () => new Map(groups.map((group) => [String(group.id), group.name])),
    [groups],
  );

  useEffect(() => {
    const next = emailDraft.trim();
    const timer = window.setTimeout(() => {
      setEmailQuery((current) => (current === next ? current : next));
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [emailDraft]);

  useEffect(() => {
    let canceled = false;
    setLoading(true);
    apiFetch(token, "/api/sub2api/accounts", {
      method: "POST",
      body: JSON.stringify({
        config,
        groupId,
        status,
        page,
        pageSize: SUB2API_ACCOUNT_PAGE_SIZE,
        search: emailQuery,
      }),
    })
      .then((data) => {
        if (!canceled) setResult(data);
      })
      .catch((requestError) => {
        if (!canceled) {
          setResult(null);
          toast.error({ title: "读取号池账号失败", description: requestError.message });
        }
      })
      .finally(() => {
        if (!canceled) setLoading(false);
      });
    return () => {
      canceled = true;
    };
  }, [token, config, groupId, status, page, emailQuery, reloadKey]);

  const items = result?.items || [];
  const pages = result?.pages || 1;
  const pageEmails = useMemo(
    () => items.map((account) => account.email).filter(Boolean),
    [items],
  );
  const pageSelectedCount = useMemo(
    () => pageEmails.filter((email) => selectedEmails.has(email)).length,
    [pageEmails, selectedEmails],
  );
  const pageAllSelected = pageEmails.length > 0 && pageSelectedCount === pageEmails.length;
  const pageIndeterminate = pageSelectedCount > 0 && !pageAllSelected;

  const rowVirtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => 52,
    overscan: 8,
  });

  useEffect(() => {
    if (scrollParentRef.current) {
      scrollParentRef.current.scrollTop = 0;
    }
  }, [page, groupId, status, emailQuery]);

  function toggleEmail(email, checked) {
    if (!email) return;
    setSelectedEmails((current) => {
      const next = new Set(current);
      if (checked) next.add(email);
      else next.delete(email);
      return next;
    });
  }

  function togglePage(checked) {
    setSelectedEmails((current) => {
      const next = new Set(current);
      for (const email of pageEmails) {
        if (checked) next.add(email);
        else next.delete(email);
      }
      return next;
    });
  }

  async function selectAllPages() {
    setSelectingAll(true);
    try {
      const emails = new Set();
      let pageNo = 1;
      let pageCount = 1;
      do {
        const data = await apiFetch(token, "/api/sub2api/accounts", {
          method: "POST",
          body: JSON.stringify({
            config,
            groupId,
            status,
            page: pageNo,
            pageSize: SUB2API_ACCOUNT_PAGE_SIZE,
            search: emailQuery,
          }),
        });
        for (const account of data.items || []) {
          if (account.email) emails.add(account.email);
        }
        pageCount = Number(data.pages) || 1;
        pageNo += 1;
      } while (pageNo <= pageCount && pageNo <= 1000);
      setSelectedEmails(emails);
      toast.success({ title: `已全选 ${emails.size} 个号池账号` });
    } catch (requestError) {
      toast.error({ title: "全选号池账号失败", description: requestError.message });
    } finally {
      setSelectingAll(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-foreground">号池账号</span>
          {result && (
            <Badge variant="secondary" size="sm">
              共 {result.total} 条
            </Badge>
          )}
          {selectedEmails.size > 0 && (
            <Badge variant="info" size="sm">
              跨页已选 {selectedEmails.size}
            </Badge>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setReloadKey((value) => value + 1)}
          loading={loading}
          title="刷新号池账号"
          aria-label="刷新号池账号"
        >
          <RefreshCw className="size-3.5" />
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto]">
        <Input
          type="search"
          value={emailDraft}
          onChange={(event) => setEmailDraft(event.target.value)}
          placeholder="按邮箱模糊搜索..."
          aria-label="按邮箱查询号池账号"
          startAddon={<Search className="size-3.5 text-muted-foreground" />}
          clearable
          onClear={() => setEmailDraft("")}
          className="h-8 text-xs"
        />
        <NativeSelect
          size="sm"
          aria-label="号池筛选"
          value={groupId}
          onChange={(event) => {
            setGroupId(event.target.value);
            setPage(1);
          }}
        >
          <NativeSelectOption value="">全部号池</NativeSelectOption>
          {groups.map((group) => (
            <NativeSelectOption key={group.id} value={String(group.id)}>
              {group.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          size="sm"
          aria-label="状态筛选"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <NativeSelectOption value="">全部状态</NativeSelectOption>
          <NativeSelectOption value="active">正常</NativeSelectOption>
          <NativeSelectOption value="inactive">停用</NativeSelectOption>
          <NativeSelectOption value="error">异常</NativeSelectOption>
        </NativeSelect>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-background">
        <div className="flex items-center gap-3 border-b border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
          <Checkbox
            checked={pageAllSelected}
            indeterminate={pageIndeterminate}
            disabled={selectingAll || !pageEmails.length}
            onCheckedChange={(checked) => togglePage(Boolean(checked))}
            aria-label="全选当前页号池账号"
          />
          <span className="flex-1 font-medium">账号 / 分组</span>
          <span className="font-medium">状态</span>
        </div>

        <div
          ref={scrollParentRef}
          className="virtual-scroll-viewport relative h-64 overflow-y-auto"
          aria-busy={loading}
        >
          {loading && !items.length ? (
            <div className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground">
              <Spinner size="sm" />
              <span>正在读取号池账号…</span>
            </div>
          ) : !items.length ? (
            <Empty size="sm" className="h-full border-0 py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Mail className="size-4" />
                </EmptyMedia>
                <EmptyTitle className="text-sm">
                  {emailQuery ? `未找到匹配“${emailQuery}”的账号` : "暂无账号"}
                </EmptyTitle>
                <EmptyDescription className="text-xs">
                  可切换号池、状态筛选或点击刷新重试。
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div
              style={{
                height: `${rowVirtualizer.getTotalSize()}px`,
                width: "100%",
                position: "relative",
              }}
            >
              {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                const account = items[virtualRow.index];
                const isChecked = Boolean(account.email) && selectedEmails.has(account.email);
                const groupLabel = account.groupIds
                  .map((id) => groupNames.get(String(id)) || id)
                  .join("、") || "未分组";
                return (
                  <div
                    key={account.id}
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      height: `${virtualRow.size}px`,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                    className={cn(
                      "flex items-center gap-3 border-b border-border/60 px-3 text-xs transition-colors hover:bg-muted/40",
                      isChecked && "bg-primary/5",
                    )}
                  >
                    <Checkbox
                      checked={isChecked}
                      disabled={!account.email}
                      onCheckedChange={(checked) => toggleEmail(account.email, Boolean(checked))}
                      aria-label={account.email ? `选择 ${account.email}` : "缺少邮箱无法选择"}
                    />
                    <div
                      className="min-w-0 flex-1 cursor-pointer py-1.5"
                      onClick={() => account.email && toggleEmail(account.email, !isChecked)}
                    >
                      <div className="truncate font-medium text-foreground" title={account.name}>
                        {account.email || account.name}
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        {groupLabel}
                      </div>
                    </div>
                    <Badge
                      variant={STATUS_BADGE_VARIANT[account.status] || "outline"}
                      size="sm"
                      dot
                      className="shrink-0"
                    >
                      {SUB2API_ACCOUNT_STATUS_LABELS[account.status] || account.status || "未知"}
                      {account.schedulable ? "" : " · 不调度"}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={selectAllPages}
            loading={selectingAll}
            loadingText="全选中"
            disabled={loading || !result?.total}
          >
            <CheckSquare className="size-3.5" />
            全选全部
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setSelectedEmails(new Set())}
            disabled={selectingAll || !selectedEmails.size}
          >
            <Trash2 className="size-3.5" />
            清空
          </Button>
          <Button
            type="button"
            size="xs"
            onClick={() => onAddToTasks([...selectedEmails])}
            disabled={selectingAll || !selectedEmails.size}
          >
            <ListPlus className="size-3.5" />
            加入任务 ({selectedEmails.size})
          </Button>
        </div>

        {pages > 1 && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>
              {page} / {pages} 页
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              disabled={loading || page <= 1}
              aria-label="上一页"
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onClick={() => setPage((value) => Math.min(pages, value + 1))}
              disabled={loading || page >= pages}
              aria-label="下一页"
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
