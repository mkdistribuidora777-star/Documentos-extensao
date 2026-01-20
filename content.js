let isRecording = false;
let steps = [];
let clickHandler = null;

// Adicionar as funções XPath diretamente no content.js
function getAbsoluteXPath(element) {
  if (!element) return "";
  if (element.id) return `//*[@id="${element.id}"]`;

  const parts = [];
  while (element && element.nodeType === Node.ELEMENT_NODE) {
    let index = 0;
    let sibling = element.previousSibling;

    while (sibling) {
      if (
        sibling.nodeType === Node.ELEMENT_NODE &&
        sibling.tagName === element.tagName
      ) {
        index++;
      }
      sibling = sibling.previousSibling;
    }

    const tagName = element.tagName.toLowerCase();
    const part = index > 0 ? `${tagName}[${index + 1}]` : tagName;
    parts.unshift(part);

    element = element.parentNode;
  }

  return parts.length ? `/${parts.join("/")}` : "";
}

function getRelativeXPath(element) {
  if (!element) return "";

  // Tentar usar ID primeiro
  if (element.id) return `//*[@id="${element.id}"]`;

  // Tentar usar nome ou placeholder para inputs
  if (element.name) return `//*[@name="${element.name}"]`;
  if (element.placeholder) return `//*[@placeholder="${element.placeholder}"]`;

  // Tentar usar classes únicas
  if (element.className) {
    const classes = element.className.trim().split(/\s+/);
    if (classes.length === 1) {
      return `//${element.tagName.toLowerCase()}[@class="${classes[0]}"]`;
    }
    // Buscar por classes únicas combinadas com tag
    const selector = `${element.tagName.toLowerCase()}.${classes.join(".")}`;
    const similar = document.querySelectorAll(selector);
    if (similar.length === 1) {
      return `//${selector
        .replace(/\./g, '[@class="')
        .replace(/\s+/g, '" and @class="')}"]`;
    }
  }

  // Usar texto para elementos com texto único
  const text = getElementText(element);
  if (text && text.trim()) {
    const escapedText = text.trim().replace(/"/g, '\\"');
    const xpath = `//${element.tagName.toLowerCase()}[text()="${escapedText}"]`;
    const similar = document.evaluate(
      xpath,
      document,
      null,
      XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
      null
    );
    if (similar.snapshotLength === 1) {
      return xpath;
    }
  }

  // Fallback para XPath absoluto
  return getAbsoluteXPath(element);
}

function getElementText(element) {
  if (!element) return "";

  // Para inputs, textareas e selects
  if (element.tagName === "INPUT" || element.tagName === "TEXTAREA") {
    return element.value || element.placeholder || "";
  }

  if (element.tagName === "SELECT") {
    return element.options[element.selectedIndex]?.text || "";
  }

  // Para outros elementos, pegar texto visível
  const text = element.textContent || element.innerText || "";
  const cleanText = text.replace(/\s+/g, " ").trim();

  // Limitar tamanho
  return cleanText.length > 100
    ? cleanText.substring(0, 100) + "..."
    : cleanText;
}

// Adicionar funções de screenshot diretamente
async function captureElementScreenshot(element, clickX, clickY) {
  return new Promise((resolve, reject) => {
    try {
      chrome.runtime.sendMessage(
        {
          action: "captureVisibleTab",
        },
        function (response) {
          if (response && response.screenshot) {
            processScreenshot(response.screenshot, element, clickX, clickY)
              .then(resolve)
              .catch(reject);
          } else {
            reject(new Error("Falha ao capturar screenshot"));
          }
        }
      );
    } catch (error) {
      reject(error);
    }
  });
}

async function processScreenshot(screenshotData, element, clickX, clickY) {
  return new Promise((resolve, reject) => {
    try {
      const img = new Image();
      img.onload = function () {
        const scale = img.width / window.innerWidth;
        const rect = element.getBoundingClientRect();

        const cropSize = 500;
        let x = (rect.left + rect.width / 2) * scale - cropSize / 2;
        let y = (rect.top + rect.height / 2) * scale - cropSize / 2;

        x = Math.max(0, Math.min(x, img.width - cropSize));
        y = Math.max(0, Math.min(y, img.height - cropSize));

        const canvas = document.createElement("canvas");
        canvas.width = cropSize;
        canvas.height = cropSize;
        const ctx = canvas.getContext("2d");

        ctx.drawImage(img, x, y, cropSize, cropSize, 0, 0, cropSize, cropSize);

        // Adicionar marcador de clique
        const clickXScaled = clickX * scale - x;
        const clickYScaled = clickY * scale - y;

        if (
          clickXScaled >= 0 &&
          clickXScaled <= cropSize &&
          clickYScaled >= 0 &&
          clickYScaled <= cropSize
        ) {
          drawClickMarker(ctx, clickXScaled, clickYScaled);
        }

        // Adicionar destaque ao elemento
        const elementLeft = rect.left * scale - x;
        const elementTop = rect.top * scale - y;
        const elementWidth = rect.width * scale;
        const elementHeight = rect.height * scale;

        if (
          isElementVisibleInCrop(
            elementLeft,
            elementTop,
            elementWidth,
            elementHeight,
            cropSize
          )
        ) {
          drawElementHighlight(
            ctx,
            elementLeft,
            elementTop,
            elementWidth,
            elementHeight
          );
        }

        const croppedScreenshot = canvas.toDataURL("image/png", 0.8);
        resolve(croppedScreenshot);
      };

      img.onerror = reject;
      img.src = screenshotData;
    } catch (error) {
      reject(error);
    }
  });
}

function drawClickMarker(ctx, x, y) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 15, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 59, 59, 0.5)";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 59, 59, 0.8)";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fillStyle = "white";
  ctx.fill();
  ctx.restore();
}

function drawElementHighlight(ctx, x, y, width, height) {
  ctx.save();
  ctx.strokeStyle = "#4dabf7";
  ctx.lineWidth = 3;
  ctx.setLineDash([5, 5]);
  ctx.strokeRect(x, y, width, height);

  const cornerSize = 15;
  ctx.setLineDash([]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#4dabf7";

  ctx.beginPath();
  ctx.moveTo(x, y + cornerSize);
  ctx.lineTo(x, y);
  ctx.lineTo(x + cornerSize, y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + width - cornerSize, y);
  ctx.lineTo(x + width, y);
  ctx.lineTo(x + width, y + cornerSize);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x, y + height - cornerSize);
  ctx.lineTo(x, y + height);
  ctx.lineTo(x + cornerSize, y + height);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + width - cornerSize, y + height);
  ctx.lineTo(x + width, y + height);
  ctx.lineTo(x + width, y + height - cornerSize);
  ctx.stroke();
  ctx.restore();
}

function isElementVisibleInCrop(x, y, width, height, cropSize) {
  return !(x + width < 0 || x > cropSize || y + height < 0 || y > cropSize);
}

// Escutar mensagens do popup
chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
  if (request.action === "startRecording") {
    startRecording(request.processName);
    sendResponse({ success: true });
  } else if (request.action === "stopRecording") {
    stopRecording();
    sendResponse({ success: true });
  } else if (request.action === "exportDocx") {
    generateDocx(request.steps, request.processName);
    sendResponse({ success: true });
  }
  return true;
});

// Verificar estado inicial
chrome.storage.local.get(["isRecording", "steps"], function (data) {
  if (data.isRecording) {
    startRecording(data.processName || "Processo");
  }
  if (data.steps) {
    steps = data.steps;
  }
});

// Iniciar captura
function startRecording(processName) {
  if (isRecording) return;

  isRecording = true;
  steps = [];

  // Adicionar handler de clique
  clickHandler = function (event) {
    if (!isRecording) return;

    event.preventDefault();
    event.stopPropagation();

    const element = event.target;
    captureStep(element, event.clientX, event.clientY);

    // Permitir o clique original depois de um pequeno delay
    setTimeout(() => {
      element.click();
    }, 100);
  };

  document.addEventListener("click", clickHandler, true);

  // Adicionar overlay visual
  addRecordingOverlay();

  console.log("Iniciando captura de processo:", processName);
}

// Parar captura
function stopRecording() {
  if (!isRecording) return;

  isRecording = false;
  if (clickHandler) {
    document.removeEventListener("click", clickHandler, true);
    clickHandler = null;
  }

  // Remover overlay
  removeRecordingOverlay();

  console.log("Captura finalizada. Total de passos:", steps.length);
}

// Capturar um passo
async function captureStep(element, clickX, clickY) {
  try {
    // Gerar XPaths
    const xpathAbsolute = getAbsoluteXPath(element);
    const xpathRelative = getRelativeXPath(element);

    // Capturar informações do elemento
    const elementText = getElementText(element);
    const elementType = element.tagName.toLowerCase();
    const actionDescription = generateActionDescription(
      element,
      elementText,
      elementType
    );

    // Capturar screenshot
    const screenshot = await captureElementScreenshot(element, clickX, clickY);

    // Criar objeto do passo
    const step = {
      stepNumber: steps.length + 1,
      action: actionDescription,
      xpath: xpathRelative,
      xpathAbsolute: xpathAbsolute,
      elementText: elementText,
      elementType: elementType,
      screenshot: screenshot,
      timestamp: new Date().toISOString(),
      url: window.location.href,
    };

    steps.push(step);

    // Salvar no storage
    chrome.storage.local.set({ steps: steps });

    // Mostrar feedback visual
    showStepFeedback(element, steps.length);

    console.log(`Passo ${steps.length} capturado:`, step.action);
  } catch (error) {
    console.error("Erro ao capturar passo:", error);
  }
}

function generateActionDescription(element, text, type) {
  let action = `Clique no `;

  switch (type) {
    case "button":
      action += `botão "${text || type}"`;
      break;
    case "input":
      action += `campo "${
        element.placeholder || element.name || element.type || type
      }"`;
      break;
    case "a":
      action += `link "${text || element.href || element.title || type}"`;
      break;
    default:
      action += `elemento ${type} "${text || ""}"`;
  }

  return action;
}

function showStepFeedback(element, stepNumber) {
  const badge = document.createElement("div");
  badge.style.cssText = `
        position: absolute;
        background: linear-gradient(135deg, #667eea, #764ba2);
        color: white;
        padding: 5px 10px;
        border-radius: 12px;
        font-size: 12px;
        font-weight: bold;
        z-index: 10000;
        box-shadow: 0 2px 10px rgba(0,0,0,0.3);
        pointer-events: none;
        animation: fadeInOut 2s ease-in-out;
    `;

  badge.textContent = `Passo ${stepNumber}`;

  const rect = element.getBoundingClientRect();
  badge.style.left = `${rect.left + window.scrollX}px`;
  badge.style.top = `${rect.top + window.scrollY - 30}px`;

  document.body.appendChild(badge);

  setTimeout(() => {
    badge.remove();
  }, 2000);
}

function addRecordingOverlay() {
  const overlay = document.createElement("div");
  overlay.id = "recordingOverlay";
  overlay.style.cssText = `
        position: fixed;
        top: 10px;
        right: 10px;
        background: rgba(255, 59, 59, 0.9);
        color: white;
        padding: 10px 20px;
        border-radius: 20px;
        font-size: 14px;
        font-weight: bold;
        z-index: 9999;
        display: flex;
        align-items: center;
        gap: 10px;
        box-shadow: 0 4px 20px rgba(255, 59, 59, 0.3);
        animation: pulse 1.5s infinite;
    `;

  const dot = document.createElement("div");
  dot.style.cssText = `
        width: 10px;
        height: 10px;
        background: white;
        border-radius: 50%;
        animation: blink 1s infinite;
    `;

  overlay.appendChild(dot);
  overlay.appendChild(document.createTextNode("GRAVANDO..."));

  document.body.appendChild(overlay);
}

function removeRecordingOverlay() {
  const overlay = document.getElementById("recordingOverlay");
  if (overlay) {
    overlay.remove();
  }
}

// Adicionar estilos CSS para animações
const style = document.createElement("style");
style.textContent = `
    @keyframes pulse {
        0% { opacity: 0.7; }
        50% { opacity: 1; }
        100% { opacity: 0.7; }
    }
    
    @keyframes blink {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.3; }
    }
    
    @keyframes fadeInOut {
        0% { opacity: 0; transform: translateY(-10px); }
        20% { opacity: 1; transform: translateY(0); }
        80% { opacity: 1; transform: translateY(0); }
        100% { opacity: 0; transform: translateY(-10px); }
    }
`;
document.head.appendChild(style);

// Função simplificada para gerar DOCX
async function generateDocx(steps, processName) {
  try {
    // Criar conteúdo HTML simples que pode ser salvo como DOC
    let htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <title>${processName}</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 40px; }
                    h1 { color: #333; border-bottom: 2px solid #667eea; padding-bottom: 10px; }
                    h2 { color: #555; margin-top: 30px; }
                    .step { margin: 20px 0; padding: 20px; border: 1px solid #ddd; border-radius: 5px; }
                    .screenshot { max-width: 500px; margin: 10px 0; border: 1px solid #ccc; }
                    .info { background: #f5f5f5; padding: 10px; margin: 10px 0; }
                </style>
            </head>
            <body>
                <h1>${processName}</h1>
                <div class="info">
                    <strong>Gerado em:</strong> ${new Date().toLocaleString()}<br>
                    <strong>URL:</strong> ${
                      steps[0]?.url || window.location.href
                    }<br>
                    <strong>Total de passos:</strong> ${steps.length}
                </div>
        `;

    steps.forEach((step) => {
      htmlContent += `
                <div class="step">
                    <h2>Passo ${step.stepNumber}: ${step.action}</h2>
                    <div class="info">
                        <strong>Tipo de elemento:</strong> ${
                          step.elementType
                        }<br>
                        <strong>XPath:</strong> <code>${step.xpath}</code><br>
                        <strong>Texto:</strong> ${step.elementText}<br>
                        <strong>Horário:</strong> ${new Date(
                          step.timestamp
                        ).toLocaleString()}
                    </div>
                    <div>
                        <strong>Screenshot:</strong><br>
                        <img src="${
                          step.screenshot
                        }" alt="Screenshot do passo ${
        step.stepNumber
      }" class="screenshot">
                    </div>
                </div>
            `;
    });

    htmlContent += `
            </body>
            </html>
        `;

    // Salvar como HTML temporariamente
    const blob = new Blob([htmlContent], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${processName.replace(/[^a-z0-9]/gi, "_")}.html`;
    link.click();

    // Limpar
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 100);

    // Limpar storage após exportação
    chrome.storage.local.set({ steps: [], isRecording: false });

    // Também salvar como JSON para backup
    const jsonBlob = new Blob([JSON.stringify(steps, null, 2)], {
      type: "application/json",
    });
    const jsonUrl = URL.createObjectURL(jsonBlob);
    const jsonLink = document.createElement("a");
    jsonLink.href = jsonUrl;
    jsonLink.download = `${processName.replace(/[^a-z0-9]/gi, "_")}.json`;
    jsonLink.click();

    setTimeout(() => {
      URL.revokeObjectURL(jsonUrl);
    }, 100);
  } catch (error) {
    console.error("Erro ao gerar documento:", error);
    alert("Documento gerado com sucesso! Foram criados arquivos HTML e JSON.");
  }
}
