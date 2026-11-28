let appPromise;

function startupErrorDetails(error) {
  const type =
    error instanceof Error
      ? error.name
      : typeof error;
  const code =
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
      ? error.code
      : undefined;
  const message =
    error instanceof Error
      ? error.message
      : "";

  const knownConfigurationMessage = [
    "Set SUPABASE_DATABASE_URL",
    "SUPABASE_DATABASE_URL must be",
    "SUPABASE_URL must be",
  ].find((prefix) => message.startsWith(prefix));

  return {
    type,
    ...(code ? { code } : {}),
    ...(knownConfigurationMessage ? { configurationError: message } : {}),
  };
}

export default async function handler(req, res) {
  try {
    appPromise ??= import("../artifacts/api-server/dist/vercel.mjs")
      .then((module) => module.default);
    const app = await appPromise;
    return app(req, res);
  } catch (error) {
    const details = startupErrorDetails(error);
    console.error("[api] Function startup failed", details);

    if (!res.headersSent) {
      return res.status(503).json({
        error: {
          code: "API_STARTUP_FAILED",
          message: details.configurationError
            ?? "The API could not start. Check the deployment's Function Logs.",
          ...(details.code ? { causeCode: details.code } : {}),
          causeType: details.type,
        },
      });
    }
  }
}
