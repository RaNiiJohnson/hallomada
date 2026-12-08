"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { PasswordInput } from "@/components/ui/password-input";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  Loader2,
  SmartphoneIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

// Deep links of the Expo app (apps/mobile, scheme "hallomada").
const APP_HOME_URL = "hallomada:///account";

function isMobileBrowser() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function ResetPasswordContent() {
  const t = useTranslations("auth.resetPassword");
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  // The mobile app requests the reset with "?from=app": hand the token back to
  // it, and keep the web form as a fallback (e-mail opened on a computer).
  const fromApp = searchParams.get("from") === "app";
  const appResetUrl = `hallomada:///auth/reset-password?token=${encodeURIComponent(token)}`;
  const [success, setSuccess] = useState(false);
  const [continueOnWeb, setContinueOnWeb] = useState(false);

  useEffect(() => {
    if (fromApp && token && isMobileBrowser()) {
      window.location.assign(appResetUrl);
    }
  }, [fromApp, token, appResetUrl]);

  const ResetPasswordSchema = z
    .object({
      password: z.string().min(8, { message: t("form.passwordError") }),
      confirmPassword: z.string(),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: t("form.confirmPasswordError"),
      path: ["confirmPassword"],
    });

  const form = useForm<z.infer<typeof ResetPasswordSchema>>({
    resolver: zodResolver(ResetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const {
    formState: { isSubmitting },
  } = form;

  async function onSubmit(values: z.infer<typeof ResetPasswordSchema>) {
    if (!token) {
      toast.error(t("toast.invalidToken"));
      return;
    }

    await authClient.resetPassword({
      newPassword: values.password,
      token,
      fetchOptions: {
        onSuccess: () => {
          setSuccess(true);
        },
        onError: (error) => {
          toast.error(error?.error?.message ?? t("toast.error"));
        },
      },
    });
  }

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-xl border-0">
          <CardHeader className="space-y-4 pb-6 text-center">
            <div className="space-y-2">
              <CardTitle className="text-2xl font-bold">
                {t("invalid.title")}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {t("invalid.subtitle")}
              </p>
            </div>
          </CardHeader>
          <CardContent className="text-center">
            <Button asChild className="w-full h-11">
              <Link href="/forgot-password">{t("invalid.cta")}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-xl border-0">
          <CardHeader className="space-y-4 pb-6 text-center">
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <CheckCircleIcon className="w-8 h-8 text-primary" />
              </div>
            </div>
            <div className="space-y-2">
              <CardTitle className="text-2xl font-bold">
                {t("success.title")}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {t("success.subtitle")}
              </p>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {fromApp && (
              <Button asChild className="w-full h-11">
                <a href={APP_HOME_URL}>{t("app.successCta")}</a>
              </Button>
            )}
            <Button
              variant={fromApp ? "outline" : "default"}
              className="w-full h-11"
              onClick={() => router.push("/login")}
            >
              {t("success.cta")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (fromApp && !continueOnWeb) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-xl border-0">
          <CardHeader className="space-y-4 pb-6 text-center">
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <SmartphoneIcon className="w-8 h-8 text-primary" />
              </div>
            </div>
            <div className="space-y-2">
              <CardTitle className="text-2xl font-bold">
                {t("app.title")}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {t("app.subtitle")}
              </p>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button asChild className="w-full h-11">
              <a href={appResetUrl}>{t("app.open")}</a>
            </Button>
            <Button
              variant="outline"
              className="w-full h-11"
              onClick={() => setContinueOnWeb(true)}
            >
              {t("app.continueOnWeb")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <Button variant="outline" className="absolute top-4 left-4">
        <Link href="/login" className="flex items-center">
          <ArrowLeftIcon className="mr-2 h-4 w-4" /> {t("back")}
        </Link>
      </Button>
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-xl border-0">
          <CardHeader className="space-y-4 pb-8 text-center">
            <div className="space-y-2">
              <CardTitle className="text-2xl font-bold">{t("title")}</CardTitle>
              <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("form.password")}</FormLabel>
                      <FormControl>
                        <PasswordInput
                          autoComplete="new-password"
                          placeholder={t("form.passwordPlaceholder")}
                          className="h-11"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("form.confirmPassword")}</FormLabel>
                      <FormControl>
                        <PasswordInput
                          autoComplete="new-password"
                          placeholder={t("form.confirmPasswordPlaceholder")}
                          className="h-11"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full h-11"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      {t("form.submitting")}
                    </>
                  ) : (
                    t("form.submit")
                  )}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordContent />
    </Suspense>
  );
}
