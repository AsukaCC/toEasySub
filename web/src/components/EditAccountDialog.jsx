import React, { useEffect, useState } from "react";
import { Check, KeyRound, Mail, ShieldCheck } from "lucide-react";
import { Button } from "@asukacc/liquid-sc/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@asukacc/liquid-sc/dialog";
import { Input } from "@asukacc/liquid-sc/input";
import { Label } from "@asukacc/liquid-sc/label";
import { Spinner } from "@asukacc/liquid-sc/spinner";
import { toast } from "@asukacc/liquid-sc/toast";
import { apiFetch } from "../lib/console-utils.js";

export function EditAccountDialog({ job, token, onClose, onSaved }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpSecret, setTotpSecret] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!job || !token) return undefined;
    let canceled = false;
    setEmail(job.email || "");
    setPassword("");
    setTotpSecret("");
    setLoading(true);
    apiFetch(token, `/api/jobs/${job.id}/credentials`)
      .then((data) => {
        if (!canceled) {
          setEmail(data.email || job.email || "");
          setPassword(data.password || "");
          setTotpSecret(data.totpSecret || "");
        }
      })
      .catch((requestError) => {
        if (!canceled) toast.error({ title: "读取账号资料失败", description: requestError.message });
      })
      .finally(() => {
        if (!canceled) setLoading(false);
      });
    return () => {
      canceled = true;
    };
  }, [job?.id, token]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!job || saving || loading) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      toast.warning({ title: "请输入账号邮箱" });
      return;
    }
    setSaving(true);
    try {
      const data = await apiFetch(token, `/api/jobs/${job.id}/credentials`, {
        method: "POST",
        body: JSON.stringify({
          email: trimmedEmail,
          password,
          totpSecret: totpSecret.trim(),
        }),
      });
      toast.success({ title: "账号资料已更新", description: data.job?.email || trimmedEmail });
      onSaved(data.job);
      onClose();
    } catch (requestError) {
      toast.error({ title: "保存账号资料失败", description: requestError.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={Boolean(job)}
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent size="md" glass="thick">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>修改账号资料</DialogTitle>
            <DialogDescription>
              修改当前任务的邮箱、登录密码或 2FA 密钥；敏感信息仅存于本机凭据库，不写入日志。
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="space-y-3.5">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
                <Spinner size="sm" />
                <span>正在读取当前账号凭据…</span>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-account-email" required>
                    账号（邮箱）
                  </Label>
                  <Input
                    id="edit-account-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="name@example.com"
                    autoComplete="off"
                    spellCheck={false}
                    startAddon={<Mail className="size-4 text-muted-foreground" />}
                    clearable
                    onClear={() => setEmail("")}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-account-password">登录密码</Label>
                  <Input
                    id="edit-account-password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="留空则清除密码（改用邮箱验证码登录）"
                    autoComplete="new-password"
                    spellCheck={false}
                    startAddon={<KeyRound className="size-4 text-muted-foreground" />}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-account-totp">2FA 密钥（TOTP Secret）</Label>
                  <Input
                    id="edit-account-totp"
                    type="password"
                    value={totpSecret}
                    onChange={(event) => setTotpSecret(event.target.value)}
                    placeholder="Base32 密钥，留空则清除 2FA"
                    autoComplete="off"
                    spellCheck={false}
                    startAddon={<ShieldCheck className="size-4 text-muted-foreground" />}
                    inputClassName="font-mono"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    自动忽略空格与连字符；保存后下次登录、重登或上传 Sub2API 将使用最新资料。
                  </p>
                </div>
              </>
            )}
          </DialogBody>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              取消
            </Button>
            <Button type="submit" loading={saving} loadingText="保存中" disabled={loading || !email.trim()}>
              <Check className="size-4" />
              保存修改
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
