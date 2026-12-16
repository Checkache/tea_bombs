(function () {
  "use strict";

  const ORDERS_ENABLED = false;

  const GOOGLE_SHEETS_URL =
    "https://script.google.com/macros/s/AKfycbwXKy9ut77nQpWy8GDa5YcpUuKxrTo9tamNEo1BqgvpjvuRoyHMx61RXOJLG3OVxXZH/exec";

  function escapeForSheets(value) {
    if (typeof value === "string" && /^[=+\-@]/.test(value)) {
      return "'" + value;
    }
    return value;
  }

  const teaFlavors = [
    "Имбирный лимон",
    "Спелый барбарис",
    "Манговый рай",
    "Хамелеон",
    "Пина Колада",
    "Мятная малина",
    "Таежный",
    "Мишки Гамми",
    "1001 Ночь",
    "Манго Улун",
    "Ганпаудер",
    "Анчан",
  ];

  let cart = [];
  let currentProduct = null;
  let selectedTeas = [];
  let activeModal = null;
  let modalReturnFocus = null;

  const loader = document.getElementById("page-loader");
  const navToggle = document.getElementById("navToggle");
  const nav = document.getElementById("nav");
  const header = document.getElementById("header");
  const cartBtn = document.getElementById("cartBtn");
  const cartCountEl = document.getElementById("cartCount");
  const cartModal = document.getElementById("cartModal");
  const cartItemsContainer = document.getElementById("cartItemsContainer");
  const cartTotalPriceEl = document.getElementById("cartTotalPrice");
  const checkoutBtn = document.getElementById("checkoutBtn");
  const teaSelectModal = document.getElementById("teaSelectModal");
  const teaSlotsContainer = document.getElementById("teaSlotsContainer");
  const confirmTeaSelectionBtn = document.getElementById("confirmTeaSelection");
  const quantityModal = document.getElementById("quantityModal");
  const quantityProductName = document.getElementById("quantityProductName");
  const qtyInput = document.getElementById("qtyInput");
  const qtyDecrease = document.getElementById("qtyDecrease");
  const qtyIncrease = document.getElementById("qtyIncrease");
  const confirmQuantityBtn = document.getElementById("confirmQuantity");

  const contactForm = document.getElementById("contactForm");
  const nameInput = document.getElementById("name");
  const phoneInput = document.getElementById("phone");
  const emailInput = document.getElementById("email");
  const commentInput = document.getElementById("comment");
  const submitBtn = document.getElementById("submit-btn");
  const commentCount = document.getElementById("comment-count");
  const charCounter = document.querySelector(".char-counter");
  const formFeedback = document.getElementById("form-feedback");

  async function sendToGoogleSheets(orderData) {
    try {
      const sheetsData = {
        name: orderData.name,
        phone: escapeForSheets(orderData.phone),
        email: orderData.email || "",
        comment: orderData.comment || "",
        items: orderData.items.map((item) => ({
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          teaSelection: item.teaSelection || [],
        })),
      };

      const response = await fetch(GOOGLE_SHEETS_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(sheetsData),
      });

      const responseText = await response.text();
      let result;
      try {
        result = JSON.parse(responseText);
      } catch (_) {
        result = {
          success: false,
          error: responseText || "Неверный ответ сервера",
        };
      }

      return { success: !!result.success, error: result.error };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  function loadCart() {
    const saved = localStorage.getItem("teaBombsCart");
    if (saved) {
      try {
        const storedCart = JSON.parse(saved);
        cart = Array.isArray(storedCart)
          ? storedCart.filter((item) => item && typeof item === "object")
          : [];
      } catch (e) {
        cart = [];
      }
    }
    updateCartUI();
  }

  function saveCart() {
    localStorage.setItem("teaBombsCart", JSON.stringify(cart));
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 },
  );

  function setNavOpen(isOpen, restoreFocus = false) {
    if (!navToggle || !nav) return;
    const isMobile = window.matchMedia("(max-width: 768px)").matches;
    nav.classList.toggle("open", isOpen);
    navToggle.classList.toggle("open", isOpen);
    navToggle.setAttribute("aria-expanded", String(isOpen));
    navToggle.setAttribute("aria-label", isOpen ? "Закрыть меню" : "Открыть меню");
    nav.setAttribute("aria-hidden", String(isMobile && !isOpen));
    nav.inert = isMobile && !isOpen;
    if (!isOpen && restoreFocus) navToggle.focus();
  }

  setNavOpen(false);

  if (navToggle && nav) {
    navToggle.addEventListener("click", () => {
      setNavOpen(!nav.classList.contains("open"));
    });
    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setNavOpen(false));
    });
  }

  window.addEventListener("resize", () => {
    if (
      nav &&
      (!window.matchMedia("(max-width: 768px)").matches ||
        !nav.classList.contains("open"))
    ) {
      setNavOpen(false);
    }
  });

  window.addEventListener(
    "scroll",
    () => {
      if (header) header.classList.toggle("scrolled", window.scrollY > 20);
    },
    { passive: true },
  );

  function updateCartUI() {
    const totalItems = cart.reduce((sum, item) => sum + (Number(item?.quantity) || 0), 0);
    if (cartCountEl) {
      cartCountEl.textContent = totalItems;
      cartCountEl.style.display = totalItems > 0 ? "flex" : "none";
    }

    if (!cartItemsContainer) return;

    cartItemsContainer.replaceChildren();
    let totalSum = 0;

    if (cart.length === 0) {
      const emptyMessage = document.createElement("p");
      emptyMessage.className = "empty-cart-msg";
      emptyMessage.textContent = "Корзина пуста";
      cartItemsContainer.appendChild(emptyMessage);
    } else {
      cart.forEach((item, index) => {
        const quantity = Number(item?.quantity) || 0;
        const price = Number(item?.price) || 0;
        const itemTotal = price * quantity;
        const itemName = String(item?.name ?? "Товар");
        const minQuantity = Number(item?.minQuantity) || 1;
        totalSum += itemTotal;

        const row = document.createElement("div");
        row.className = "cart-item";

        const info = document.createElement("div");
        info.className = "cart-item-info";

        const title = document.createElement("h4");
        title.textContent = itemName;
        if (minQuantity > 1) {
          title.append(document.createTextNode(` (мин. ${minQuantity} шт)`));
        }

        const details = document.createElement("p");
        details.textContent = Array.isArray(item?.teaSelection)
          ? item.teaSelection.map((tea) => String(tea)).join(", ")
          : "";

        const quantityControls = document.createElement("div");
        quantityControls.className = "cart-item-qty";

        const decrease = document.createElement("button");
        decrease.type = "button";
        decrease.className = "qty-decrease";
        decrease.dataset.index = String(index);
        decrease.textContent = "−";
        decrease.setAttribute("aria-label", `Уменьшить количество товара ${itemName}`);
        decrease.disabled = quantity <= minQuantity;

        const quantityLabel = document.createElement("span");
        quantityLabel.textContent = String(quantity);
        quantityLabel.setAttribute("aria-label", `Количество: ${quantity}`);

        const increase = document.createElement("button");
        increase.type = "button";
        increase.className = "qty-increase";
        increase.dataset.index = String(index);
        increase.textContent = "+";
        increase.setAttribute("aria-label", `Увеличить количество товара ${itemName}`);
        increase.disabled = quantity >= 99;

        quantityControls.append(decrease, quantityLabel, increase);

        const total = document.createElement("p");
        const totalStrong = document.createElement("strong");
        totalStrong.textContent = `${itemTotal} ₽`;
        total.appendChild(totalStrong);

        info.append(title, details, quantityControls, total);

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "cart-item-remove";
        remove.dataset.index = String(index);
        remove.textContent = "×";
        remove.setAttribute("aria-label", `Удалить товар ${itemName} из корзины`);

        row.append(info, remove);
        cartItemsContainer.appendChild(row);
      });

      document.querySelectorAll(".qty-decrease").forEach((btn) => {
        btn.addEventListener("click", function () {
          const index = Number(this.dataset.index);
          const item = cart[index];
          const minQuantity = Number(item?.minQuantity) || 1;

          if (item && item.quantity > minQuantity) {
            item.quantity--;
            saveCart();
            updateCartUI();
          }
        });
      });

      document.querySelectorAll(".qty-increase").forEach((btn) => {
        btn.addEventListener("click", function () {
          const item = cart[Number(this.dataset.index)];
          if (item && item.quantity < 99) {
            item.quantity++;
            saveCart();
            updateCartUI();
          }
        });
      });

      document.querySelectorAll(".cart-item-remove").forEach((btn) => {
        btn.addEventListener("click", function () {
          const index = Number(this.dataset.index);
          if (!Number.isInteger(index) || index < 0 || index >= cart.length) return;
          cart.splice(index, 1);
          saveCart();
          updateCartUI();
        });
      });
    }

    if (cartTotalPriceEl) {
      cartTotalPriceEl.textContent = `${totalSum} ₽`;
    }
  }

  const modalFocusableSelector =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function openModal(modal, preferredFocus) {
    if (!modal) return;

    if (!activeModal) modalReturnFocus = document.activeElement;
    if (activeModal && activeModal !== modal) {
      activeModal.style.display = "none";
      activeModal.setAttribute("aria-hidden", "true");
    }

    activeModal = modal;
    modal.style.display = "block";
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");

    const firstFocusable = modal.querySelector(modalFocusableSelector);
    const target = preferredFocus || firstFocusable || modal;
    requestAnimationFrame(() => target.focus());
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.style.display = "none";
    modal.setAttribute("aria-hidden", "true");

    if (activeModal !== modal) return;
    activeModal = null;
    document.body.classList.remove("modal-open");

    const focusTarget = modalReturnFocus;
    modalReturnFocus = null;
    if (focusTarget?.isConnected && !focusTarget.disabled) {
      requestAnimationFrame(() => focusTarget.focus());
    }
  }

  function openCart() {
    openModal(cartModal);
  }

  if (cartBtn) cartBtn.addEventListener("click", openCart);

  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", () => {
      closeModal(cartModal);
      const contacts = document.getElementById("contacts");
      if (contacts) contacts.scrollIntoView({ behavior: "smooth" });
    });
  }

  document.querySelectorAll(".close-modal").forEach((btn) => {
    btn.addEventListener("click", function () {
      closeModal(this.closest(".modal"));
    });
  });

  window.addEventListener("click", (e) => {
    if (e.target.classList.contains("modal")) closeModal(e.target);
  });

  window.addEventListener("keydown", (e) => {
    if (activeModal) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal(activeModal);
        return;
      }

      if (e.key === "Tab") {
        const focusable = Array.from(
          activeModal.querySelectorAll(modalFocusableSelector),
        ).filter(
          (element) =>
            !element.hidden && element.getAttribute("aria-hidden") !== "true",
        );

        if (focusable.length === 0) {
          e.preventDefault();
          activeModal.focus();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!activeModal.contains(document.activeElement)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
          return;
        }

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }

    if (e.key === "Escape" && nav?.classList.contains("open")) {
      e.preventDefault();
      setNavOpen(false, true);
    }
  });

  function openQuantityModal(product) {
    currentProduct = product;
    currentProduct.quantity = product.minQuantity || 1;
    if (qtyInput) {
      qtyInput.value = currentProduct.quantity;
      qtyInput.min = product.minQuantity || 1;
      qtyInput.max = 500;
    }
    if (quantityProductName) {
      quantityProductName.textContent = `${product.name} (мин. ${product.minQuantity} шт)`;
    }
    openModal(quantityModal, qtyInput || quantityModal);
  }

  if (qtyDecrease) {
    qtyDecrease.addEventListener("click", () => {
      const val = parseInt(qtyInput.value) || currentProduct?.minQuantity || 1;
      const minQty = currentProduct?.minQuantity || 1;

      if (val > minQty) {
        qtyInput.value = val - 1;
        if (currentProduct) currentProduct.quantity = val - 1;
      } else {
        alert(`Минимальное количество: ${minQty} шт`);
      }
    });
  }

  if (qtyIncrease) {
    qtyIncrease.addEventListener("click", () => {
      const val = parseInt(qtyInput.value) || currentProduct?.minQuantity || 1;
      if (val < 500) {
        qtyInput.value = val + 1;
        if (currentProduct) currentProduct.quantity = val + 1;
      }
    });
  }

  if (qtyInput) {
    qtyInput.addEventListener("change", () => {
      let val = parseInt(qtyInput.value);
      const minQty = currentProduct?.minQuantity || 1;

      if (isNaN(val) || val < minQty) {
        val = minQty;
        alert(`Минимальное количество: ${minQty} шт`);
      }
      if (val > 500) val = 500;

      qtyInput.value = val;
      if (currentProduct) currentProduct.quantity = val;
    });
  }

  if (confirmQuantityBtn) {
    confirmQuantityBtn.addEventListener("click", () => {
      if (!currentProduct) return;
      currentProduct.quantity = parseInt(qtyInput.value) || 1;
      if (currentProduct.type === "simple") {
        addToCartDirect(currentProduct);
      } else {
        openTeaSelectionModal(currentProduct);
      }
    });
  }

  document.querySelectorAll(".js-chocolate-variant").forEach((select) => {
    select.addEventListener("change", function () {
      const card = this.closest(".product-card");
      const variants = card?.dataset.variants ? JSON.parse(card.dataset.variants) : null;
      if (!variants || !this.value) return;
      const priceEl = card?.querySelector(".product-price");
      if (priceEl) priceEl.textContent = variants[this.value] + " ₽";
    });
  });

  document.querySelectorAll(".js-add-to-cart").forEach((btn) => {
    btn.addEventListener("click", function () {
      const card = this.closest(".product-card");
      if (!card) return;

      const type = card.dataset.type;
      const count = parseInt(card.dataset.count) || 1;
      const minQuantity = parseInt(card.dataset.minQuantity) || 1;

      let price = parseInt(card.dataset.price) || 0;
      let teaSelection = [];

      const variants = card.dataset.variants ? JSON.parse(card.dataset.variants) : null;
      if (variants) {
        const variantSelect = card.querySelector(".js-chocolate-variant");
        const selected = variantSelect?.value;
        if (selected && variants[selected] != null) {
          price = variants[selected];
          teaSelection = [selected];
        }
      }

      const product = {
        id: card.dataset.id,
        name: card.querySelector(".product-name")?.textContent || "Товар",
        price,
        type: type,
        count: count,
        minQuantity: minQuantity,
        quantity: minQuantity,
        teaSelection,
      };

      openQuantityModal(product);
    });
  });

  function addToCartDirect(product) {
    if (!ORDERS_ENABLED) return;

    if (product.quantity < (product.minQuantity || 1)) {
      alert(
        `Минимальное количество для "${product.name}": ${product.minQuantity} шт`,
      );
      return;
    }

    const existingIndex = cart.findIndex(
      (item) =>
        item.id === product.id &&
        JSON.stringify(item.teaSelection) ===
          JSON.stringify(product.teaSelection),
    );

    if (existingIndex > -1) {
      cart[existingIndex].quantity += product.quantity;
    } else {
      cart.push({ ...product });
    }

    saveCart();
    updateCartUI();
    openCart();
  }

  function openTeaSelectionModal(product) {
    if (!teaSlotsContainer || !teaSelectModal) return;

    teaSlotsContainer.replaceChildren();
    selectedTeas = new Array(product.count).fill("");

    for (let i = 0; i < product.count; i++) {
      const slotDiv = document.createElement("div");
      slotDiv.className = "tea-slot";

      const heading = document.createElement("h4");
      heading.textContent = `Бомбочка ${i + 1}`;

      const select = document.createElement("select");
      select.className = "tea-select";
      select.dataset.index = String(i);
      select.setAttribute("aria-label", `Выберите вкус для бомбочки ${i + 1}`);

      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Выберите вкус";
      placeholder.disabled = true;
      placeholder.selected = true;
      select.appendChild(placeholder);

      teaFlavors.forEach((flavor) => {
        const option = document.createElement("option");
        option.value = flavor;
        option.textContent = flavor;
        select.appendChild(option);
      });

      slotDiv.append(heading, select);
      teaSlotsContainer.appendChild(slotDiv);
    }

    if (confirmTeaSelectionBtn) {
      confirmTeaSelectionBtn.onclick = () => {
        const selects = teaSlotsContainer.querySelectorAll(".tea-select");
        const selections = [];
        let allFilled = true;

        selects.forEach((select) => {
          if (!select.value) {
            allFilled = false;
            select.style.borderColor = "#d9534f";
          } else {
            selections.push(select.value);
            select.style.borderColor = "var(--color-beige)";
          }
        });

        if (!allFilled) {
          alert("Пожалуйста, выберите чай для всех бомбочек.");
          return;
        }

        currentProduct.teaSelection = selections;
        addToCartDirect(currentProduct);
        closeModal(teaSelectModal);
      };
    }

    openModal(teaSelectModal, teaSlotsContainer.querySelector(".tea-select"));
  }

  function validateName(name) {
    name = name.trim();
    if (!name || name.length < 2 || name.length > 100) {
      return {
        isValid: false,
        message: "Имя должно содержать от 2 до 100 символов",
      };
    }
    const nameRegex = /^[A-Za-zА-Яа-яЁё\s-]+$/;
    if (!nameRegex.test(name)) {
      return {
        isValid: false,
        message: "Имя может содержать только буквы, пробел и дефис",
      };
    }
    return { isValid: true, message: "" };
  }

  function validatePhone(phone) {
    const digits = phone.replace(/\D/g, "");
    if (digits.length !== 11) {
      return { isValid: false, message: "Телефон должен содержать 11 цифр" };
    }
    if (digits[0] !== "7" && digits[0] !== "8") {
      return { isValid: false, message: "Номер должен начинаться с 7 или 8" };
    }
    return { isValid: true, message: "" };
  }

  function validateEmail(email) {
    if (!email) return { isValid: true, message: "" };
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return {
        isValid: false,
        message: "Введите корректный email (например: name@domain.ru)",
      };
    }
    return { isValid: true, message: "" };
  }

  function validateComment(comment) {
    if (comment && comment.length > 300) {
      return {
        isValid: false,
        message: "Комментарий не должен превышать 300 символов",
      };
    }
    return { isValid: true, message: "" };
  }

  function formatPhone(input) {
    let value = input.value.replace(/\D/g, "");
    if (value.length === 0) {
      input.value = "";
      return;
    }
    if (value[0] === "7" || value[0] === "8") {
      let formatted = "+7";
      if (value.length > 1) formatted += " (" + value.substring(1, 4);
      if (value.length >= 4) formatted += ") " + value.substring(4, 7);
      if (value.length >= 7) formatted += "-" + value.substring(7, 9);
      if (value.length >= 9) formatted += "-" + value.substring(9, 11);
      input.value = formatted;
    } else {
      input.value = value;
    }
  }

  function setupFormValidation() {
    if (!contactForm || !nameInput || !phoneInput || !submitBtn) return;

    function setFormFeedback(message, state = "") {
      if (!formFeedback) return;
      formFeedback.textContent = message;
      formFeedback.dataset.state = state;
    }

    function ensureErrorElement(inputId, errorId) {
      if (!document.getElementById(errorId)) {
        const input = document.getElementById(inputId);
        if (input) {
          const errorDiv = document.createElement("div");
          errorDiv.className = "validation-message";
          errorDiv.id = errorId;
          errorDiv.setAttribute("aria-live", "polite");
          errorDiv.setAttribute("aria-atomic", "true");
          input.parentNode.insertBefore(errorDiv, input.nextSibling);
        }
      }
    }

    ensureErrorElement("name", "name-error");
    ensureErrorElement("phone", "phone-error");
    ensureErrorElement("email", "email-error");
    ensureErrorElement("comment", "comment-error");

    phoneInput.addEventListener("input", function () {
      formatPhone(this);
      validateField(this, validatePhone, "phone-error");
    });

    nameInput.addEventListener("input", function () {
      validateField(this, validateName, "name-error");
    });

    if (emailInput) {
      emailInput.addEventListener("input", function () {
        validateField(this, validateEmail, "email-error");
      });
    }

    if (commentInput && commentCount && charCounter) {
      commentInput.addEventListener("input", function () {
        validateField(this, validateComment, "comment-error");
        const length = this.value.length;
        commentCount.textContent = length;
        if (length > 280 && length <= 300) {
          charCounter.classList.add("warning");
          charCounter.classList.remove("danger");
        } else if (length > 300) {
          charCounter.classList.add("danger");
          charCounter.classList.remove("warning");
        } else {
          charCounter.classList.remove("warning", "danger");
        }
      });
    }

    function validateField(input, validator, errorId) {
      const errorEl = document.getElementById(errorId);
      if (!errorEl) return;

      const result = validator(input.value);
      input.setAttribute("aria-invalid", String(!result.isValid));
      setFormFeedback("");

      if (result.isValid) {
        input.classList.add("valid");
        input.classList.remove("invalid");
        errorEl.textContent = "";
        errorEl.classList.remove("visible");
      } else {
        input.classList.add("invalid");
        input.classList.remove("valid");
        errorEl.textContent = result.message;
        errorEl.classList.add("visible");
        input.style.animation = "none";
        input.offsetHeight;
        input.style.animation = "shake 0.3s ease-in-out";
        setTimeout(() => {
          input.style.animation = "";
        }, 300);
      }

      updateSubmitButton();
    }

    function isFormValid() {
      const nameValid = validateName(nameInput.value).isValid;
      const phoneValid = validatePhone(phoneInput.value).isValid;
      const emailValid = emailInput
        ? validateEmail(emailInput.value).isValid
        : true;
      const commentValid = commentInput
        ? validateComment(commentInput.value).isValid
        : true;
      return nameValid && phoneValid && emailValid && commentValid;
    }

    function validateCartQuantities() {
      for (const item of cart) {
        const minQuantity = item.minQuantity || 1;
        if (item.quantity < minQuantity) {
          return {
            valid: false,
            message: `Товар "${item.name}" должен быть в количестве не менее ${minQuantity} шт`,
          };
        }
      }
      return { valid: true };
    }

    function updateSubmitButton() {
      submitBtn.disabled = !ORDERS_ENABLED || !isFormValid();
      if (nameInput.value === "")
        nameInput.classList.remove("valid", "invalid");
      if (phoneInput.value === "")
        phoneInput.classList.remove("valid", "invalid");
      if (emailInput && emailInput.value === "")
        emailInput.classList.remove("valid", "invalid");
      if (commentInput && commentInput.value === "")
        commentInput.classList.remove("valid", "invalid");
    }

    updateSubmitButton();

    contactForm.removeEventListener("submit", contactForm._submitHandler);

    const submitHandler = async (e) => {
      e.preventDefault();

      if (!isFormValid()) {
        const fields = [
          [nameInput, validateName, "name-error"],
          [phoneInput, validatePhone, "phone-error"],
          [emailInput, validateEmail, "email-error"],
          [commentInput, validateComment, "comment-error"],
        ].filter(([input]) => input);
        const invalidField = fields.find(([input, validator]) => !validator(input.value).isValid);
        if (invalidField) {
          validateField(invalidField[0], invalidField[1], invalidField[2]);
          invalidField[0].focus();
        }
        setFormFeedback("Пожалуйста, проверьте отмеченные поля.", "error");
        return;
      }

      if (!ORDERS_ENABLED) {
        setFormFeedback("Магазин временно не принимает заказы.", "info");
        return;
      }
      
      const quantityCheck = validateCartQuantities();
      if (!quantityCheck.valid) {
        setFormFeedback(quantityCheck.message, "error");
        return;
      }

      if (cart.length === 0) {
        setFormFeedback("Корзина пуста. Добавьте товары перед заказом.", "error");
        return;
      }

      const name = nameInput.value.trim();
      const phone = phoneInput.value.trim();
      const email = emailInput ? emailInput.value.trim() : "";
      const comment = commentInput ? commentInput.value.trim() : "";

      const originalText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = "Отправка...";

      try {
        const orderData = {
          name,
          phone,
          email,
          comment,
          items: cart.map((item) => ({
            name: item.name,
            price: item.price,
            quantity: item.quantity,
            teaSelection: item.teaSelection || [],
          })),
        };

        const sheetsResult = await sendToGoogleSheets(orderData);

        if (sheetsResult.success) {
          setFormFeedback("Спасибо! Ваш заказ принят.", "success");

          cart = [];
          saveCart();
          updateCartUI();
          contactForm.reset();
          if (commentCount) commentCount.textContent = "0";
          if (charCounter) charCounter.classList.remove("warning", "danger");

          [nameInput, phoneInput, emailInput, commentInput].forEach((input) => {
            if (input) {
              input.classList.remove("valid", "invalid");
              input.style.animation = "";
              input.setAttribute("aria-invalid", "false");
            }
          });

          ["name-error", "phone-error", "email-error", "comment-error"].forEach(
            (id) => {
              const errorEl = document.getElementById(id);
              if (errorEl) {
                errorEl.textContent = "";
                errorEl.classList.remove("visible");
              }
            },
          );

          if (cartModal) closeModal(cartModal);
        } else {
          setFormFeedback("Не удалось отправить заказ. Пожалуйста, попробуйте позже.", "error");
        }
      } catch (error) {
        setFormFeedback("Не удалось отправить заказ. Пожалуйста, попробуйте позже.", "error");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
        updateSubmitButton();
      }
    };

    if (contactForm._submitHandler) {
      contactForm.removeEventListener("submit", contactForm._submitHandler);
    }

    contactForm._submitHandler = submitHandler;
    contactForm.addEventListener("submit", submitHandler);
  }

  function initFaqAccordion() {
    const faqItems = document.querySelectorAll(".faq-item");
    faqItems.forEach((item) => {
      const question = item.querySelector(".faq-question");
      if (!question) return;
      question.addEventListener("click", () => {
        item.classList.toggle("active");
      });
    });
  }

  window.addEventListener("load", () => {
    setTimeout(() => {
      if (loader) {
        loader.classList.add("hidden");
        setTimeout(() => loader.remove(), 500);
      }
    }, 300);
    loadCart();
  });

  document.addEventListener("DOMContentLoaded", () => {
    document
      .querySelectorAll(".fade-in-section")
      .forEach((section) => observer.observe(section));
    initFaqAccordion();
    setupFormValidation();
  });
})();
