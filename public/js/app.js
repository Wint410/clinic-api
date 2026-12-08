import "./theme.js";
import "./auth.js";

const passwordInput = document.getElementById("password");
const passwordToggle = document.getElementById("passwordToggle");

const eyeIcon = `
  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/>
  <circle cx="12" cy="12" r="3"/>
`;

const eyeOffIcon = `
  <path d="m3 3 18 18"/>
  <path d="M10.584 10.587a2 2 0 0 0 2.828 2.828"/>
  <path d="M9.363 5.365A9.77 9.77 0 0 1 12 5c6.4 0 10 7 10 7a13.2 13.2 0 0 1-3.2 3.9"/>
  <path d="M6.61 6.61C3.6 8.4 2 12 2 12s3.6 7 10 7c1.2 0 2.3-.2 3.3-.6"/>
`;

passwordToggle.addEventListener("click", () => {
  const isHidden = passwordInput.type === "password";

  passwordInput.type = isHidden ? "text" : "password";

  passwordToggle.querySelector("svg").innerHTML = isHidden
    ? eyeOffIcon
    : eyeIcon;

  passwordToggle.setAttribute(
    "aria-label",
    isHidden ? "Скрыть пароль" : "Показать пароль",
  );
});
