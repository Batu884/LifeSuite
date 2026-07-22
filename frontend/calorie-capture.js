(function () {
  "use strict";

  const PRODUCT_FIELDS = [
    "code", "product_name", "product_name_tr", "brands", "serving_size",
    "serving_quantity", "nutriments"
  ].join(",");
  let liveReader = null;
  let liveControls = null;
  let liveBarcodeAccepted = false;

  function setCaptureBusy(button, busy, label) {
    if (!button) return;
    if (!button.dataset.originalLabel) button.dataset.originalLabel = button.innerHTML;
    button.disabled = busy;
    button.classList.toggle("capture-busy", busy);
    button.innerHTML = busy
      ? `<span class="capture-spinner" aria-hidden="true"></span><span>${label}</span>`
      : button.dataset.originalLabel;
  }

  function showCaptureError(message) {
    if (typeof showToast === "function") showToast(message, "error");
  }

  function showCaptureNote(text, type) {
    const note = document.getElementById("calorie-capture-note");
    if (!note) return;
    note.textContent = text;
    note.className = `calorie-capture-note ${type || ""}`.trim();
    note.classList.remove("hidden");
  }

  function prefillCalorieEntry(result, note) {
    openCalorieModal(result.meal || "snacks");
    document.getElementById("calorie-food-name").value = result.name;
    document.getElementById("calorie-amount").value = result.calories;
    document.getElementById("calorie-meal").value = result.meal || "snacks";
    showCaptureNote(note, result.type);
  }

  async function decodeBarcodeImage(file) {
    if (!window.ZXingBrowser || !window.ZXingBrowser.BrowserMultiFormatReader) {
      throw new Error("The barcode scanner did not load. Restart the app and try again.");
    }
    const imageUrl = URL.createObjectURL(file);
    try {
      const reader = new window.ZXingBrowser.BrowserMultiFormatReader();
      const result = await reader.decodeFromImageUrl(imageUrl);
      const barcode = String(result && result.getText ? result.getText() : "").replace(/\D/g, "");
      if (!/^\d{8,14}$/.test(barcode)) throw new Error("No supported food barcode was found in that photo.");
      return barcode;
    } finally {
      URL.revokeObjectURL(imageUrl);
    }
  }

  async function fetchProduct(barcode) {
    const path = `/api/v3/product/${encodeURIComponent(barcode)}?lc=tr&fields=${encodeURIComponent(PRODUCT_FIELDS)}`;
    const endpoints = [
      `https://tr.openfoodfacts.org${path}`,
      `https://world.openfoodfacts.org${path}`
    ];
    let lastError = null;
    for (const endpoint of endpoints) {
      try {
        const response = await fetch(endpoint, { headers: { "Accept": "application/json" } });
        const data = await response.json().catch(() => ({}));
        const product = LifeSuiteUtils.extractBarcodeProduct(data, barcode);
        if (product) return product;
        if (data && data.product) throw new Error("This product has no calorie information yet.");
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error("Product not found. You can still add it manually.");
  }

  async function lookupBarcodeAndPrefill(barcode) {
    const product = await fetchProduct(barcode);
    const brand = product.brand && !product.name.toLowerCase().includes(product.brand.toLowerCase())
      ? `${product.brand} - ` : "";
    prefillCalorieEntry({ ...product, name: `${brand}${product.name}`, meal: "snacks", type: "barcode" },
      `${product.calories} kcal ${product.basis}. Barcode ${product.barcode}. Open Food Facts data may be incomplete; review before adding.`);
  }

  function updateScannerStatus(message, state) {
    const status = document.getElementById("barcode-scanner-status");
    if (!status) return;
    status.textContent = message;
    status.dataset.state = state || "scanning";
  }

  function stopLiveBarcodeCamera() {
    if (liveControls && typeof liveControls.stop === "function") liveControls.stop();
    liveControls = null;
    const video = document.getElementById("barcode-scanner-video");
    if (video && video.srcObject) {
      video.srcObject.getTracks().forEach(track => track.stop());
      video.srcObject = null;
    }
    liveReader = null;
  }

  async function acceptLiveBarcode(barcode, controls) {
    if (liveBarcodeAccepted) return;
    const normalized = String(barcode || "").replace(/\D/g, "");
    if (!/^\d{8,14}$/.test(normalized)) return;
    liveBarcodeAccepted = true;
    if (controls && typeof controls.stop === "function") controls.stop();
    stopLiveBarcodeCamera();
    updateScannerStatus(`Barcode ${normalized} detected. Finding product...`, "found");
    try {
      const product = await fetchProduct(normalized);
      window.closeBarcodeScanner();
      const brand = product.brand && !product.name.toLowerCase().includes(product.brand.toLowerCase())
        ? `${product.brand} - ` : "";
      prefillCalorieEntry({ ...product, name: `${brand}${product.name}`, meal: "snacks", type: "barcode" },
        `${product.calories} kcal ${product.basis}. Barcode ${product.barcode}. Open Food Facts data may be incomplete; review before adding.`);
    } catch (error) {
      liveBarcodeAccepted = false;
      updateScannerStatus(error.message || "Product not found. Try another barcode.", "error");
      setTimeout(() => {
        const modal = document.getElementById("barcode-scanner-modal");
        if (modal && modal.classList.contains("active")) window.startLiveBarcodeScanner();
      }, 900);
    }
  }

  window.startLiveBarcodeScanner = async function () {
    const modal = document.getElementById("barcode-scanner-modal");
    const video = document.getElementById("barcode-scanner-video");
    if (!modal || !modal.classList.contains("active") || !video || liveControls) return;
    if (!window.ZXingBrowser || !window.ZXingBrowser.BrowserMultiFormatReader) {
      updateScannerStatus("The barcode scanner did not load. Use Choose photo instead.", "error");
      return;
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      updateScannerStatus("Live camera is unavailable. Use Choose photo instead.", "error");
      return;
    }
    liveBarcodeAccepted = false;
    updateScannerStatus("Point the rear camera at the barcode", "scanning");
    try {
      liveReader = new window.ZXingBrowser.BrowserMultiFormatReader();
      const controls = await liveReader.decodeFromConstraints({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      }, video, (result, _error, controls) => {
        if (result && typeof result.getText === "function") acceptLiveBarcode(result.getText(), controls);
      });
      if (liveBarcodeAccepted || !modal.classList.contains("active")) controls.stop();
      else liveControls = controls;
    } catch (error) {
      stopLiveBarcodeCamera();
      const denied = error && (error.name === "NotAllowedError" || error.name === "SecurityError");
      updateScannerStatus(denied
        ? "Camera permission was denied. Allow it in Android settings or choose a photo."
        : "Could not start the camera. Use Choose photo instead.", "error");
    }
  };

  window.onAndroidCameraPermission = function (granted) {
    if (granted) window.startLiveBarcodeScanner();
    else updateScannerStatus("Camera permission is required for live scanning.", "error");
  };

  window.openBarcodeScanner = function () {
    stopLiveBarcodeCamera();
    liveBarcodeAccepted = false;
    openModal("barcode-scanner-modal");
    updateScannerStatus("Starting camera...", "scanning");
    if (window.AndroidCameraBridge && typeof window.AndroidCameraBridge.requestCameraPermission === "function") {
      window.AndroidCameraBridge.requestCameraPermission();
    } else {
      window.startLiveBarcodeScanner();
    }
  };

  window.closeBarcodeScanner = function () {
    stopLiveBarcodeCamera();
    closeModal("barcode-scanner-modal");
  };

  window.stopLiveBarcodeCamera = stopLiveBarcodeCamera;

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("That image could not be opened."));
      };
      image.src = url;
    });
  }

  async function prepareFoodPhoto(file) {
    const image = await loadImage(file);
    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d", { alpha: false });
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  }

  async function analyzeFoodPhoto(file) {
    const provider = typeof getAIProvider === "function"
      ? getAIProvider()
      : ((appData.settings && appData.settings.ai_provider) || "openai");
    if (provider === "deepseek") {
      throw new Error("Food photo analysis needs OpenAI or another vision-capable provider.");
    }
    const imageData = await prepareFoodPhoto(file);
    const apiKey = (appData.settings && appData.settings.ai_api_key) || "";
    const payload = {
      model: "gpt-4o-mini",
      temperature: 0.1,
      max_tokens: 300,
      messages: [{
        role: "user",
        content: [
          {
            type: "text",
            text: "Estimate the calories in the visible food. Consider Turkish dishes and realistic portion size. Return only JSON with keys name, calories (integer kcal for the full visible portion), confidence (low, medium, or high), meal (breakfast, lunch, dinner, or snacks), and basis (one short explanation of the assumed foods and portions). If the image is not food or is too unclear, return calories as 0."
          },
          { type: "image_url", image_url: { url: imageData, detail: "low" } }
        ]
      }]
    };
    const response = typeof requestCloudCompletion === "function"
      ? await requestCloudCompletion(provider, apiKey, payload)
      : await requestDirectVisionCompletion(provider, apiKey, payload);
    const content = response && response.choices && response.choices[0]
      && response.choices[0].message && response.choices[0].message.content;
    const result = LifeSuiteUtils.parseFoodAnalysisResponse(content);
    if (!result) throw new Error("The AI could not make a reliable estimate from that photo.");
    return result;
  }

  async function requestDirectVisionCompletion(provider, apiKey, payload) {
    if (!apiKey) throw new Error("Add your OpenAI API key in Settings before analyzing a food photo.");
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
      body: JSON.stringify({ ...payload, model: "gpt-4o-mini" })
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error && error.error.message ? error.error.message : `OpenAI returned HTTP ${response.status}.`);
    }
    return response.json();
  }

  window.captureBarcodePhoto = function (button) {
    stopLiveBarcodeCamera();
    closeModal("barcode-scanner-modal");
    const input = document.getElementById("barcode-photo-input");
    if (!input) return;
    input.value = "";
    input.dataset.buttonId = button && button.id ? button.id : "";
    input.click();
  };

  window.captureFoodPhoto = function (button) {
    const input = document.getElementById("food-photo-input");
    if (!input) return;
    input.value = "";
    input.dataset.buttonId = button && button.id ? button.id : "";
    input.click();
  };

  window.handleBarcodePhoto = async function (input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    const button = document.getElementById(input.dataset.buttonId || "barcode-capture-btn");
    setCaptureBusy(button, true, "Reading");
    try {
      const barcode = await decodeBarcodeImage(file);
      setCaptureBusy(button, true, "Finding food");
      await lookupBarcodeAndPrefill(barcode);
    } catch (error) {
      showCaptureError(error.message || "The barcode could not be read.");
    } finally {
      setCaptureBusy(button, false);
      input.value = "";
    }
  };

  window.handleFoodPhoto = async function (input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    const button = document.getElementById(input.dataset.buttonId || "food-photo-capture-btn");
    setCaptureBusy(button, true, "Analyzing");
    try {
      const result = await analyzeFoodPhoto(file);
      prefillCalorieEntry({ ...result, type: "estimate" },
        `AI estimate - ${result.confidence} confidence. ${result.basis}. Review the amount before adding.`);
    } catch (error) {
      showCaptureError(error.message || "The food photo could not be analyzed.");
    } finally {
      setCaptureBusy(button, false);
      input.value = "";
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopLiveBarcodeCamera();
  });
})();
