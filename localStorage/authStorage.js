window.authStorage = (() => {
  function load() {
    return window.siteStorage.loadAuthState();
  }

  function save(authState) {
    window.siteStorage.saveAuthState(authState);
  }

  function getCurrentUser() {
    return load().currentUser;
  }

  function signup(username, email, password) {
    const authState = load();

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim();

    const userExists = authState.users.some(
      (user) => user.email === normalizedEmail,
    );

    if (userExists) {
      return {
        ok: false,
        message: "An account with this email already exists.",
      };
    }

    const newUser = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      username: normalizedUsername,
      email: normalizedEmail,
      password,
      createdAt: new Date().toISOString(),
    };

    const nextState = {
      ...authState,
      users: [...authState.users, newUser],
      currentUser: {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
      },
    };

    save(nextState);

    return {
      ok: true,
      user: nextState.currentUser,
    };
  }

  function login(email, password) {
    const authState = load();
    const normalizedEmail = email.trim().toLowerCase();

    const user = authState.users.find(
      (savedUser) =>
        savedUser.email === normalizedEmail && savedUser.password === password,
    );

    if (!user) {
      return {
        ok: false,
        message: "Invalid email or password.",
      };
    }

    const currentUser = {
      id: user.id,
      username: user.username,
      email: user.email,
    };

    save({
      ...authState,
      currentUser,
    });

    return {
      ok: true,
      user: currentUser,
    };
  }

  function logout() {
    const authState = load();

    save({
      ...authState,
      currentUser: null,
    });
  }

  return {
    load,
    save,
    getCurrentUser,
    signup,
    login,
    logout,
  };
})();
