"use client"

import { useTranslations } from "next-intl"
import { toast } from "sonner"

type AuthError = { code?: string; message?: string }

/**
 * Systemmatica: turn better-auth errors into explicit, translated messages. A
 * missing account (`ACCOUNT_NOT_FOUND`, raised by `requireExistingAccount` in
 * packages/auth) gets its own toast with a sign-up action, so nobody waits for
 * a password reset email that is never sent.
 */
export const useAuthErrorToast = () => {
  const t = useTranslations()

  return (error: AuthError) => {
    switch (error.code) {
      case "ACCOUNT_NOT_FOUND":
        toast.error(t("auth.accountNotFound"), {
          description: t("auth.accountNotFoundDescription"),
          duration: 20_000,
          action: {
            label: t("auth.signUp"),
            onClick: () => {
              window.location.href = "/auth/sign-up"
            },
          },
        })
        return
      case "INVALID_EMAIL_OR_PASSWORD":
        toast.error(t("auth.invalidEmailOrPassword"))
        return
      case "EMAIL_NOT_VERIFIED":
        toast.error(t("auth.emailNotVerified"))
        return
      default:
        toast.error(error.message ?? t("auth.invalidEmailOrPassword"))
    }
  }
}
