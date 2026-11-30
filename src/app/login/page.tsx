"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, CheckCircle2, KeyRound } from "lucide-react";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";

const ERROR_MESSAGES: Record<string, string> = {
  cross_device:
    "다른 기기나 브라우저에서 로그인 링크를 열어 인증이 만료되었습니다. 이메일을 다시 입력하거나 메일의 6자리 인증 코드를 입력해 주세요.",
  link_expired: "로그인 링크가 만료되었거나 이미 사용되었습니다. 다시 요청해 주세요.",
  invalid_link: "올바르지 않은 로그인 링크입니다. 이메일을 다시 입력해 주세요.",
};

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnToRaw = searchParams.get("returnTo") ?? "/my";
  const returnTo =
    returnToRaw.startsWith("/") && !returnToRaw.startsWith("//") ? returnToRaw : "/my";
  const initialErrorKey = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(
    initialErrorKey ? (ERROR_MESSAGES[initialErrorKey] ?? "로그인에 실패했습니다.") : null
  );

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured()) {
      setError("Supabase 인증 환경변수가 아직 설정되지 않았습니다.");
      return;
    }

    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setError("올바른 이메일 주소를 입력해 주세요.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = `${window.location.origin}/auth/callback?returnTo=${encodeURIComponent(
        returnTo
      )}`;
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: trimmed,
        options: { emailRedirectTo: callbackUrl },
      });

      if (authError) {
        setError(authError.message);
      } else {
        setSent(true);
      }
    } catch {
      setError("로그인 메일 발송 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const token = otpCode.replace(/\s+/g, "").trim();
    if (token.length < 6) {
      setError("메일로 받은 6자리 인증 코드를 입력해 주세요.");
      return;
    }

    setVerifying(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token,
        type: "email",
      });

      if (verifyError) {
        setError("인증 코드가 올바르지 않거나 만료되었습니다. 다시 확인해 주세요.");
      } else {
        router.replace(returnTo);
        router.refresh();
      }
    } catch {
      setError("인증 확인 중 오류가 발생했습니다.");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-navy/10 bg-white p-6 shadow-xs">
      <h1 className="text-xl font-bold text-navy">이메일로 간편 로그인</h1>
      <p className="mt-1.5 text-sm leading-relaxed text-navy/65">
        관심 정책 저장, 마감 알림, 신청 기록은 로그인 후 이용할 수 있습니다. 비밀번호 없이 이메일
        링크 또는 6자리 인증 코드로 로그인합니다.
      </p>

      {sent ? (
        <div className="mt-6 space-y-5">
          <div className="rounded-2xl bg-ok/10 p-4 text-sm text-navy">
            <div className="flex items-center gap-2 font-bold text-ok">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span>인증 메일을 보냈습니다</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-navy/80">
              <strong>{email}</strong> 메일함의 로그인 링크를 누르거나, 아래에 메일의{" "}
              <strong>6자리 인증 코드</strong>를 직접 입력해 로그인할 수 있습니다.
            </p>
          </div>

          <form onSubmit={handleVerifyCode} className="space-y-3">
            <div>
              <label htmlFor="otp-code" className="block text-xs font-bold text-navy">
                6자리 인증 코드 (다른 기기에서 메일을 열었을 때)
              </label>
              <div className="relative mt-1.5">
                <KeyRound
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy/45"
                  aria-hidden="true"
                />
                <input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="예: 123456"
                  className="min-h-[48px] w-full rounded-xl border border-navy/20 pl-10 pr-4 text-base font-bold tracking-widest text-navy outline-none focus:border-accent"
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-red-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={verifying}
              className="min-h-[50px] w-full rounded-2xl bg-navy text-sm font-bold text-white hover:bg-navy/90 disabled:opacity-50"
            >
              {verifying ? "확인 중..." : "인증 코드로 로그인"}
            </button>

            <button
              type="button"
              onClick={() => {
                setSent(false);
                setOtpCode("");
                setError(null);
              }}
              className="w-full py-2 text-xs font-semibold text-navy/60 hover:text-navy"
            >
              이메일 주소 다시 입력하기
            </button>
          </form>
        </div>
      ) : (
        <form onSubmit={handleSendOtp} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-bold text-navy">
              이메일 주소
            </label>
            <div className="relative mt-1.5">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy/45"
                aria-hidden="true"
              />
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="min-h-[48px] w-full rounded-xl border border-navy/20 pl-10 pr-4 text-sm text-navy outline-none focus:border-accent"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="min-h-[50px] w-full rounded-2xl bg-accent text-sm font-bold text-white hover:bg-accent/90 disabled:opacity-50"
          >
            {loading ? "보내는 중..." : "로그인 링크·코드 받기"}
          </button>
        </form>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-white" />}>
      <LoginFormInner />
    </Suspense>
  );
}
