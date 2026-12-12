export function isTestEmailVerificationEnabled() {
  const { NODE_ENV, RAILWAY_ENVIRONMENT_ID, VENDOR_ONBOARDING_TEST_VERIFICATION } = process.env;
  return (NODE_ENV === "development" || NODE_ENV === "test") &&
    !RAILWAY_ENVIRONMENT_ID && VENDOR_ONBOARDING_TEST_VERIFICATION === "true";
}
