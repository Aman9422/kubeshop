import { ApiError, apiRequest } from "../api.js";
import { setCurrentUser, setToken } from "../auth.js";
import { button, element, heading, paragraph } from "../dom.js";
import { pageHeading } from "./common.js";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function validateCredentials(email, password) {
  if (!EMAIL_PATTERN.test(email)) return { field: "email", message: "Enter a valid email address." };
  if (password.length < 8) {
    return { field: "password", message: "Password must be at least 8 characters." };
  }
  if (password.length > 72) {
    return { field: "password", message: "Password must be at most 72 characters." };
  }
  if (new TextEncoder().encode(password).length > 72) {
    return { field: "password", message: "Password must be at most 72 bytes." };
  }
  return null;
}

function makeForm(prefix, submitText, onSubmit) {
  const emailId = `${prefix}-email`;
  const passwordId = `${prefix}-password`;
  const emailErrorId = `${prefix}-email-error`;
  const passwordErrorId = `${prefix}-password-error`;
  const hintId = `${prefix}-password-hint`;

  const emailInput = element("input", {
    id: emailId,
    type: "email",
    attributes: { autocomplete: "email", required: "true", maxlength: "255" },
  });
  const passwordInput = element("input", {
    id: passwordId,
    type: "password",
    attributes: {
      autocomplete: prefix === "login" ? "current-password" : "new-password",
      required: "true",
      minlength: "8",
      maxlength: "72",
      "aria-describedby":
        prefix === "register" ? `${hintId} ${passwordErrorId}` : passwordErrorId,
    },
  });

  const emailError = paragraph("", "field-error");
  emailError.id = emailErrorId;
  emailError.hidden = true;
  const passwordError = paragraph("", "field-error");
  passwordError.id = passwordErrorId;
  passwordError.hidden = true;

  const emailField = element("div", { className: "form-field" }, [
    element("label", { htmlFor: emailId, text: "Email" }),
    emailInput,
    emailError,
  ]);
  const passwordChildren = [
    element("label", { htmlFor: passwordId, text: "Password" }),
    passwordInput,
  ];
  if (prefix === "register") {
    const hint = paragraph("8 to 72 characters.", "field-hint");
    hint.id = hintId;
    passwordChildren.push(hint);
  }
  passwordChildren.push(passwordError);
  const passwordField = element("div", { className: "form-field" }, passwordChildren);

  const form = element(
    "form",
    { className: "auth-form", attributes: { novalidate: "true" } },
    [
      heading(2, prefix === "login" ? "Log in" : "Create account"),
      emailField,
      passwordField,
      element("button", {
        type: "submit",
        text: submitText,
        className: "button",
      }),
    ],
  );

  function clearError(input, node) {
    input.removeAttribute("aria-invalid");
    node.hidden = true;
    node.textContent = "";
  }

  function setFieldError(input, node, message) {
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", node.id);
    node.textContent = message;
    node.hidden = false;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearError(emailInput, emailError);
    clearError(passwordInput, passwordError);

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const invalid = validateCredentials(email, password);

    if (invalid) {
      const isEmail = invalid.field === "email";
      setFieldError(
        isEmail ? emailInput : passwordInput,
        isEmail ? emailError : passwordError,
        invalid.message,
      );
      (isEmail ? emailInput : passwordInput).focus();
      return;
    }

    const submitButton = form.querySelector("button[type=submit]");
    submitButton.disabled = true;
    try {
      await onSubmit(email, password);
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : "Something went wrong. Please try again.";
      setFieldError(emailInput, emailError, message);
      emailInput.focus();
    } finally {
      submitButton.disabled = false;
    }
  });

  return form;
}

export function renderAuth(container, context) {
  container.replaceChildren();
  container.setAttribute("aria-busy", "false");

  const layout = element("div", { className: "auth-layout" });
  const notice = context.consumeAuthNotice();
  if (notice) {
    layout.append(paragraph(notice, "notice"));
  }
  layout.append(pageHeading("Account"));
  container.append(layout);

  async function completeAuth() {
    const user = await apiRequest("/auth/me");
    setCurrentUser(user);
    context.onAuthChange();
    window.location.hash = context.consumeReturnTo() || "#/";
  }

  const loginForm = makeForm("login", "Log in", async (email, password) => {
    const result = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(result.access_token);
    await completeAuth();
  });

  const registerForm = makeForm(
    "register",
    "Create account",
    async (email, password) => {
      await apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      const result = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setToken(result.access_token);
      await completeAuth();
    },
  );

  const loginToggle = button("Log in");
  const registerToggle = button("Create account");
  loginToggle.setAttribute("aria-pressed", "true");
  registerToggle.setAttribute("aria-pressed", "false");
  registerForm.hidden = true;

  loginToggle.addEventListener("click", () => {
    loginForm.hidden = false;
    registerForm.hidden = true;
    loginToggle.setAttribute("aria-pressed", "true");
    registerToggle.setAttribute("aria-pressed", "false");
  });
  registerToggle.addEventListener("click", () => {
    loginForm.hidden = true;
    registerForm.hidden = false;
    loginToggle.setAttribute("aria-pressed", "false");
    registerToggle.setAttribute("aria-pressed", "true");
  });

  layout.append(
    element("div", { className: "auth-panel" }, [
      element("div", { className: "auth-switch" }, [
        loginToggle,
        registerToggle,
      ]),
      loginForm,
      registerForm,
    ]),
  );
}
