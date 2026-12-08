import { login, getProfile } from "./api.js";

const loginForm = document.getElementById("loginForm");
const message = document.getElementById("message");

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const submitButton = loginForm.querySelector(".submit-button");

  submitButton.disabled = true;
  submitButton.textContent = "Входим...";
  message.textContent = "";

  try {
    const result = await login(email, password);

    localStorage.setItem("clinic-token", result.token);

    const user = await getProfile();

    localStorage.setItem("clinic-user", JSON.stringify(user));

    window.location.href = "/dashboard.html";
  } catch (error) {
    localStorage.removeItem("clinic-token");
    localStorage.removeItem("clinic-user");

    message.textContent = error.message;
    message.style.color = "#ef4444";
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Войти";
  }
});
