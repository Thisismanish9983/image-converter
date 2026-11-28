// ========================================================
// DocuMorph Core Application Logic
// Handles:
// 1. Quota Tracking (Strictly 5 Free Conversions)
// 2. Authentication System (Login, Register, Session)
// 3. Payment Checkout System (UPI Dummy Scanner & Card Form)
// 4. Modals, UI Toggles, and Toast Notifications
// ========================================================

const App = {
  maxFreeCredits: 5,
  creditsLeft: 5,
  isPro: false,
  currentUser: null,
  selectedPlan: "monthly", // 'monthly' ($8) or 'yearly' ($79)
  selectedPaymentMethod: "upi", // 'upi' or 'card'

  init() {
    this.loadState();
    this.updateQuotaUI();
    this.updateUserUI();
    this.bindEvents();
    if (window.ConverterEngine) {
      window.ConverterEngine.init();
    }
  },

  loadState() {
    // 1. Load Quota
    const savedCredits = localStorage.getItem("documorph_credits");
    if (savedCredits !== null) {
      this.creditsLeft = parseInt(savedCredits, 10);
    } else {
      this.creditsLeft = this.maxFreeCredits;
      localStorage.setItem("documorph_credits", this.creditsLeft);
    }

    // 2. Load Pro Status
    const savedPro = localStorage.getItem("documorph_is_pro");
    this.isPro = savedPro === "true";

    // 3. Load User
    const savedUser = localStorage.getItem("documorph_current_user");
    if (savedUser) {
      try {
        this.currentUser = JSON.parse(savedUser);
      } catch (e) {
        this.currentUser = null;
      }
    }
  },

  saveState() {
    localStorage.setItem("documorph_credits", this.creditsLeft);
    localStorage.setItem("documorph_is_pro", this.isPro);
    if (this.currentUser) {
      localStorage.setItem("documorph_current_user", JSON.stringify(this.currentUser));
    } else {
      localStorage.removeItem("documorph_current_user");
    }
  },

  // ----------------------------------------------------
  // Quota Management (Strict 5 Free Uses)
  // ----------------------------------------------------
  checkAndConsumeQuota() {
    if (this.isPro) return true;

    if (this.creditsLeft > 0) {
      this.creditsLeft -= 1;
      this.saveState();
      this.updateQuotaUI();
      return true;
    } else {
      this.showToast("You have used all 5 free conversions. Please upgrade to Pro.");
      return false;
    }
  },

  updateQuotaUI() {
    const quotaPill = document.getElementById("headerQuotaPill");
    const quotaText = document.getElementById("headerQuotaText");

    if (!quotaPill || !quotaText) return;

    if (this.isPro) {
      quotaPill.className = "quota-pill pro";
      quotaText.textContent = "PRO Unlimited";
    } else {
      quotaPill.className = this.creditsLeft <= 1 ? "quota-pill low" : "quota-pill";
      quotaText.textContent = `Free Credits: ${this.creditsLeft} / ${this.maxFreeCredits}`;
    }
  },

  // ----------------------------------------------------
  // Authentication (Login / Register)
  // ----------------------------------------------------
  login(email, password) {
    const users = JSON.parse(localStorage.getItem("documorph_registered_users") || "[]");
    const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());

    if (!user) {
      this.showToast("Account not found. Please create an account first.");
      return false;
    }

    if (user.password !== password) {
      this.showToast("Incorrect password. Please try again.");
      return false;
    }

    this.currentUser = user;
    if (user.isPro) this.isPro = true;
    this.saveState();
    this.updateUserUI();
    this.updateQuotaUI();
    this.closeAuthModal();
    this.showToast(`Welcome back, ${user.name}!`);
    return true;
  },

  register(name, email, password) {
    const users = JSON.parse(localStorage.getItem("documorph_registered_users") || "[]");
    const exists = users.some(u => u.email.toLowerCase() === email.toLowerCase());

    if (exists) {
      this.showToast("An account with this email already exists. Please log in.");
      return false;
    }

    const newUser = {
      name: name,
      email: email,
      password: password,
      isPro: false,
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    localStorage.setItem("documorph_registered_users", JSON.stringify(users));

    this.currentUser = newUser;
    this.saveState();
    this.updateUserUI();
    this.closeAuthModal();
    this.showToast(`Account created successfully! Welcome, ${name}!`);
    return true;
  },

  logout() {
    this.currentUser = null;
    this.saveState();
    this.updateUserUI();
    this.showToast("You have been logged out.");
  },

  updateUserUI() {
    const authActions = document.getElementById("headerAuthActions");
    if (!authActions) return;

    if (this.currentUser) {
      authActions.innerHTML = `
        <div class="user-account-btn" id="userMenuBtn" title="${this.currentUser.email}">
          <div class="user-avatar-sm">${this.currentUser.name.charAt(0).toUpperCase()}</div>
          <span>${this.currentUser.name.split(" ")[0]}</span>
        </div>
        <button type="button" class="btn-outline" style="padding: 6px 14px; font-size: 0.82rem;" id="logoutBtn">
          Log out
        </button>
      `;

      const logoutBtn = document.getElementById("logoutBtn");
      if (logoutBtn) logoutBtn.addEventListener("click", () => this.logout());
    } else {
      authActions.innerHTML = `
        <button type="button" class="btn-outline" id="headerLoginBtn">Log in</button>
        <button type="button" class="btn-primary" id="headerRegisterBtn">Get Started</button>
      `;

      const loginBtn = document.getElementById("headerLoginBtn");
      const regBtn = document.getElementById("headerRegisterBtn");
      if (loginBtn) loginBtn.addEventListener("click", () => this.openAuthModal("login"));
      if (regBtn) regBtn.addEventListener("click", () => this.openAuthModal("register"));
    }
  },

  // ----------------------------------------------------
  // Payment System ($8/mo & $79/yr with UPI Scanner & Card)
  // ----------------------------------------------------
  openPaymentModal(plan = "monthly") {
    this.selectedPlan = plan;
    const modal = document.getElementById("paymentModal");
    const planPill = document.getElementById("paymentPlanPill");
    const amountElem = document.getElementById("paymentAmountDisplay");
    const cardPayBtnText = document.getElementById("cardPayBtnText");
    const upiPayBtnText = document.getElementById("upiPayBtnText");
    const upiAmountText = document.getElementById("upiAmountText");

    if (plan === "yearly") {
      if (planPill) planPill.textContent = "Annual Pro Plan (Save 18%)";
      if (amountElem) amountElem.textContent = "$79";
      if (cardPayBtnText) cardPayBtnText.textContent = "Pay $79.00 Securely";
      if (upiPayBtnText) upiPayBtnText.textContent = "Verify & Complete $79.00 Payment";
      if (upiAmountText) upiAmountText.textContent = "$79.00 (approx. ₹6,700)";
    } else {
      if (planPill) planPill.textContent = "Monthly Pro Plan";
      if (amountElem) amountElem.textContent = "$8";
      if (cardPayBtnText) cardPayBtnText.textContent = "Pay $8.00 Securely";
      if (upiPayBtnText) upiPayBtnText.textContent = "Verify & Complete $8.00 Payment";
      if (upiAmountText) upiAmountText.textContent = "$8.00 (approx. ₹680)";
    }

    this.switchPaymentTab(this.selectedPaymentMethod);
    if (modal) modal.classList.add("open");
  },

  closePaymentModal() {
    const modal = document.getElementById("paymentModal");
    if (modal) modal.classList.remove("open");
  },

  switchPaymentTab(method) {
    this.selectedPaymentMethod = method;
    const upiTab = document.getElementById("payTabUpi");
    const cardTab = document.getElementById("payTabCard");
    const upiPanel = document.getElementById("upiPanel");
    const cardPanel = document.getElementById("cardPanel");

    if (method === "upi") {
      if (upiTab) upiTab.classList.add("active");
      if (cardTab) cardTab.classList.remove("active");
      if (upiPanel) upiPanel.classList.add("active");
      if (cardPanel) cardPanel.classList.remove("active");
    } else {
      if (cardTab) cardTab.classList.add("active");
      if (upiTab) upiTab.classList.remove("active");
      if (cardPanel) cardPanel.classList.add("active");
      if (upiPanel) upiPanel.classList.remove("active");
    }
  },

  processSuccessfulPayment() {
    this.isPro = true;
    if (this.currentUser) {
      this.currentUser.isPro = true;
    }
    this.saveState();
    this.updateQuotaUI();
    this.closePaymentModal();
    this.openSuccessModal();
  },

  openUpgradeModal() {
    this.openPaymentModal("monthly");
  },

  openSuccessModal() {
    const modal = document.getElementById("successModal");
    if (modal) modal.classList.add("open");
  },

  closeSuccessModal() {
    const modal = document.getElementById("successModal");
    if (modal) modal.classList.remove("open");
  },

  // ----------------------------------------------------
  // Auth Modal Controls
  // ----------------------------------------------------
  openAuthModal(type = "login") {
    const modal = document.getElementById("authModal");
    const loginTab = document.getElementById("authTabLogin");
    const regTab = document.getElementById("authTabRegister");
    const loginForm = document.getElementById("loginForm");
    const regForm = document.getElementById("registerForm");

    if (!modal) return;

    if (type === "register") {
      loginTab.classList.remove("active");
      regTab.classList.add("active");
      loginForm.style.display = "none";
      regForm.style.display = "block";
    } else {
      regTab.classList.remove("active");
      loginTab.classList.add("active");
      regForm.style.display = "none";
      loginForm.style.display = "block";
    }

    modal.classList.add("open");
  },

  closeAuthModal() {
    const modal = document.getElementById("authModal");
    if (modal) modal.classList.remove("open");
  },

  // ----------------------------------------------------
  // UI Event Bindings
  // ----------------------------------------------------
  bindEvents() {
    const quotaPill = document.getElementById("headerQuotaPill");
    if (quotaPill) {
      quotaPill.addEventListener("click", () => {
        if (!this.isPro) this.openPaymentModal("monthly");
      });
    }

    document.querySelectorAll(".modal-close-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        this.closePaymentModal();
        this.closeAuthModal();
        this.closeSuccessModal();
      });
    });

    document.querySelectorAll(".modal-overlay").forEach(modal => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) {
          modal.classList.remove("open");
        }
      });
    });

    const payTabUpi = document.getElementById("payTabUpi");
    const payTabCard = document.getElementById("payTabCard");
    if (payTabUpi) payTabUpi.addEventListener("click", () => this.switchPaymentTab("upi"));
    if (payTabCard) payTabCard.addEventListener("click", () => this.switchPaymentTab("card"));

    const cardNumberInput = document.getElementById("cardNumber");
    if (cardNumberInput) {
      cardNumberInput.addEventListener("input", (e) => {
        let val = e.target.value.replace(/\D/g, "");
        val = val.substring(0, 16);
        val = val.match(/.{1,4}/g)?.join(" ") || val;
        e.target.value = val;
      });
    }

    const cardExpiryInput = document.getElementById("cardExpiry");
    if (cardExpiryInput) {
      cardExpiryInput.addEventListener("input", (e) => {
        let val = e.target.value.replace(/\D/g, "");
        if (val.length >= 2) {
          val = val.substring(0, 2) + "/" + val.substring(2, 4);
        }
        e.target.value = val;
      });
    }

    const verifyUpiBtn = document.getElementById("verifyUpiBtn");
    if (verifyUpiBtn) {
      verifyUpiBtn.addEventListener("click", () => {
        verifyUpiBtn.disabled = true;
        verifyUpiBtn.innerHTML = `<span>⏳ Verifying UPI Transaction...</span>`;
        setTimeout(() => {
          verifyUpiBtn.disabled = false;
          verifyUpiBtn.innerHTML = `<span>✓ Verify & Complete Payment</span>`;
          this.processSuccessfulPayment();
        }, 1500);
      });
    }

    const cardForm = document.getElementById("creditCardForm");
    if (cardForm) {
      cardForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const cardPayBtn = document.getElementById("cardPayBtn");
        cardPayBtn.disabled = true;
        cardPayBtn.innerHTML = `<span>🔒 Processing Card Payment...</span>`;
        setTimeout(() => {
          cardPayBtn.disabled = false;
          cardPayBtn.innerHTML = `<span>Pay Securely</span>`;
          this.processSuccessfulPayment();
        }, 1500);
      });
    }

    const authTabLogin = document.getElementById("authTabLogin");
    const authTabRegister = document.getElementById("authTabRegister");
    const loginForm = document.getElementById("loginForm");
    const regForm = document.getElementById("registerForm");

    if (authTabLogin && authTabRegister) {
      authTabLogin.addEventListener("click", () => {
        authTabLogin.classList.add("active");
        authTabRegister.classList.remove("active");
        loginForm.style.display = "block";
        regForm.style.display = "none";
      });
      authTabRegister.addEventListener("click", () => {
        authTabRegister.classList.add("active");
        authTabLogin.classList.remove("active");
        regForm.style.display = "block";
        loginForm.style.display = "none";
      });
    }

    if (loginForm) {
      loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const email = document.getElementById("loginEmail").value.trim();
        const pass = document.getElementById("loginPassword").value;
        this.login(email, pass);
      });
    }

    if (regForm) {
      regForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("regName").value.trim();
        const email = document.getElementById("regEmail").value.trim();
        const pass = document.getElementById("regPassword").value;
        this.register(name, email, pass);
      });
    }

    document.querySelectorAll(".btn-subscribe-monthly").forEach(btn => {
      btn.addEventListener("click", () => this.openPaymentModal("monthly"));
    });
    document.querySelectorAll(".btn-subscribe-yearly").forEach(btn => {
      btn.addEventListener("click", () => this.openPaymentModal("yearly"));
    });

    const mobileToggle = document.getElementById("mobileNavToggle");
    const mobileMenu = document.getElementById("mobileNavMenu");
    if (mobileToggle && mobileMenu) {
      mobileToggle.addEventListener("click", () => {
        mobileMenu.classList.toggle("open");
      });
    }
  },

  showToast(message) {
    let toast = document.getElementById("toastNotice");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "toastNotice";
      toast.className = "toast-notice";
      document.body.appendChild(toast);
    }

    toast.innerHTML = `<span>⚡</span> <span>${message}</span>`;
    toast.classList.add("show");

    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 3800);
  }
};

window.App = App;

document.addEventListener("DOMContentLoaded", () => {
  App.init();
});
