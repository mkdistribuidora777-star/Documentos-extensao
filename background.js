// Service Worker da extensão
console.log("Background script carregado");

// Inicializar storage
chrome.runtime.onInstalled.addListener(() => {
  console.log("Process Documenter instalado");
  chrome.storage.local.set({
    isRecording: false,
    steps: [],
    processName: "Processo",
    currentTabId: null,
  });
});

// Capturar screenshot da tab visível
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log("Mensagem recebida no background:", request.action);

  if (request.action === "captureVisibleTab") {
    console.log("Capturando screenshot...");

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.captureVisibleTab(
          tabs[0].windowId,
          { format: "png" },
          (screenshot) => {
            if (chrome.runtime.lastError) {
              console.error(
                "Erro ao capturar screenshot:",
                chrome.runtime.lastError
              );
              sendResponse({ error: chrome.runtime.lastError.message });
            } else {
              console.log("Screenshot capturado com sucesso");
              sendResponse({ screenshot: screenshot });
            }
          }
        );
      }
    });
    return true; // Indica resposta assíncrona
  }

  if (request.action === "startRecording") {
    chrome.storage.local.set({
      isRecording: true,
      processName: request.processName || "Processo",
      steps: [],
    });
    sendResponse({ success: true });
    return true;
  }

  if (request.action === "stopRecording") {
    chrome.storage.local.set({ isRecording: false });
    sendResponse({ success: true });
    return true;
  }
});
