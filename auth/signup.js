document.addEventListener("DOMContentLoaded", () => {
  // Redirect if already logged in
  const currentUser = window.authStorage.getCurrentUser();
  if (currentUser) {
    window.location.href = "./dashboard.html";
    return;
  }

  const usernameInput = document.getElementById("username");
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const confirmPasswordInput = document.getElementById("confirm-password");
  const signupButton = document.getElementById("signup-button");
  const errorMessage = document.getElementById("error-message");

  signupButton.addEventListener("click", () => {
    const username = usernameInput.value.trim();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    // Validation
    if (!username) {
      showError("Please enter a username.");
      return;
    }

    if (!email) {
      showError("Please enter an email.");
      return;
    }

    if (password.length < 6) {
      showError("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      showError("Passwords do not match.");
      return;
    }

    const result = window.authStorage.signup(username, email, password);

    if (!result.ok) {
      showError(result.message);
      return;
    }

    // Success - redirect to dashboard
    window.location.href = "./dashboard.html";
  });

  // Allow Enter key to submit
  confirmPasswordInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      signupButton.click();
    }
  });

  function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove("hidden");
  }
});
