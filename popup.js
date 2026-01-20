document.addEventListener("DOMContentLoaded", function () {
  const startBtn = document.getElementById("startBtn");
  const stopBtn = document.getElementById("stopBtn");
  const exportBtn = document.getElementById("exportBtn");
  const statusDiv = document.getElementById("status");
  const stepCounter = document.getElementById("stepCounter");
  const stepCount = document.getElementById("stepCount");
  const processNameInput = document.getElementById("processName");

  // Verificar estado atual
  chrome.storage.local.get(["isRecording", "steps"], function (data) {
    updateUI(data.isRecording || false, data.steps || []);
  });

  // Iniciar captura
  startBtn.addEventListener("click", function () {
    const processName =
      processNameInput.value.trim() ||
      "Processo_" + new Date().toISOString().slice(0, 10);

    chrome.runtime.sendMessage(
      {
        action: "startRecording",
        processName: processName,
      },
      function (response) {
        if (response && response.success) {
          updateUI(true, []);

          // Enviar mensagem para content script
          chrome.tabs.query(
            { active: true, currentWindow: true },
            function (tabs) {
              chrome.tabs.sendMessage(tabs[0].id, {
                action: "startRecording",
                processName: processName,
              });
            }
          );
        }
      }
    );
  });

  // Parar captura
  stopBtn.addEventListener("click", function () {
    chrome.runtime.sendMessage(
      { action: "stopRecording" },
      function (response) {
        if (response && response.success) {
          updateUI(false, []);

          // Enviar mensagem para content script
          chrome.tabs.query(
            { active: true, currentWindow: true },
            function (tabs) {
              chrome.tabs.sendMessage(tabs[0].id, { action: "stopRecording" });
            }
          );
        }
      }
    );
  });

  // Exportar relatório
  exportBtn.addEventListener("click", function () {
    chrome.storage.local.get(["steps", "processName"], function (data) {
      if (data.steps && data.steps.length > 0) {
        exportReport(data.steps, data.processName || "Processo");
      }
    });
  });

  // Atualizar contador de passos
  chrome.storage.onChanged.addListener(function (changes) {
    if (changes.steps) {
      const steps = changes.steps.newValue || [];
      stepCount.textContent = steps.length;
      stepCounter.style.display = steps.length > 0 ? "block" : "none";
      exportBtn.disabled = steps.length === 0;
    }
    if (changes.isRecording) {
      updateUI(changes.isRecording.newValue || false, []);
    }
  });

  function updateUI(isRecording, steps) {
    if (isRecording) {
      statusDiv.className = "status active";
      statusDiv.innerHTML = "🔴 Gravando...";
      startBtn.disabled = true;
      stopBtn.disabled = false;
      processNameInput.disabled = true;
    } else {
      statusDiv.className = "status inactive";
      statusDiv.innerHTML = "⏸️ Captura inativa";
      startBtn.disabled = false;
      stopBtn.disabled = true;
      processNameInput.disabled = false;
    }

    stepCount.textContent = steps.length;
    stepCounter.style.display = steps.length > 0 ? "block" : "none";
    exportBtn.disabled = steps.length === 0;
  }

  function exportReport(steps, processName) {
    // Criar conteúdo HTML
    let html = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <title>${processName}</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 40px; }
                    h1 { color: #333; border-bottom: 2px solid #4CAF50; padding-bottom: 10px; }
                    .step { margin: 30px 0; padding: 20px; border: 1px solid #ddd; border-radius: 8px; }
                    .step-number { background: #4CAF50; color: white; padding: 5px 10px; border-radius: 4px; font-weight: bold; }
                    .screenshot { max-width: 500px; margin: 10px 0; border: 1px solid #ccc; }
                    .info { background: #f9f9f9; padding: 15px; margin: 10px 0; border-radius: 4px; }
                    .timestamp { color: #666; font-size: 12px; }
                    code { background: #f5f5f5; padding: 2px 4px; border-radius: 3px; font-family: monospace; }
                </style>
            </head>
            <body>
                <h1>${processName}</h1>
                <p><strong>Gerado em:</strong> ${new Date().toLocaleString()}</p>
                <p><strong>Total de passos:</strong> ${steps.length}</p>
                <p><strong>URL:</strong> ${steps[0]?.url || "N/A"}</p>
                <hr>
        `;

    steps.forEach((step) => {
      html += `
                <div class="step">
                    <div class="step-number">Passo ${step.stepNumber}</div>
                    <h2>${step.action}</h2>
                    
                    <div class="info">
                        <p><strong>Tipo:</strong> ${step.elementType}</p>
                        <p><strong>XPath:</strong> <code>${
                          step.xpath
                        }</code></p>
                        <p><strong>Texto:</strong> ${
                          step.elementText || "(sem texto)"
                        }</p>
                        <p><strong>XPath Absoluto:</strong> <code>${
                          step.xpathAbsolute
                        }</code></p>
                        <p class="timestamp">${new Date(
                          step.timestamp
                        ).toLocaleString()}</p>
                    </div>
                    
                    ${
                      step.screenshot
                        ? `<img src="${step.screenshot}" alt="Screenshot do passo ${step.stepNumber}" class="screenshot">`
                        : "<p>Screenshot não disponível</p>"
                    }
                </div>
            `;
    });

    html += "</body></html>";

    // Criar e baixar arquivo
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${processName.replace(/[^a-z0-9]/gi, "_")}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    // Limpar storage
    chrome.storage.local.set({ steps: [], isRecording: false });
  }
});
