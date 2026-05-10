document.addEventListener("DOMContentLoaded", () => {
  // Redirect if already logged in
  const currentUser = window.authStorage.getCurrentUser();
  if (currentUser) {
    window.location.href = "./dashboard.html";
    return;
  }

  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const loginButton = document.getElementById("login-button");
  const errorMessage = document.getElementById("error-message");

  loginButton.addEventListener("click", () => {
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      showError("Please enter both email and password.");
      return;
    }

    const result = window.authStorage.login(email, password);

    if (!result.ok) {
      showError(result.message);
      return;
    }

    // Success - redirect to dashboard
    window.location.href = "./dashboard.html";
  });

  // Allow Enter key to submit
  passwordInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      loginButton.click();
    }
  });

  function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove("hidden");
  }
});
