// Capturar screenshot do elemento
async function captureElementScreenshot(element, clickX, clickY) {
    return new Promise((resolve, reject) => {
        try {
            // Primeiro, capturar a tab visível
            chrome.runtime.sendMessage({
                action: 'captureVisibleTab'
            }, function(response) {
                if (response && response.screenshot) {
                    // Processar a imagem no content script
                    processScreenshot(response.screenshot, element, clickX, clickY)
                        .then(resolve)
                        .catch(reject);
                } else {
                    reject(new Error('Falha ao capturar screenshot'));
                }
            });
        } catch (error) {
            reject(error);
        }
    });
}

// Processar screenshot para recortar área do elemento
async function processScreenshot(screenshotData, element, clickX, clickY) {
    return new Promise((resolve, reject) => {
        try {
            const img = new Image();
            img.onload = function() {
                // Calcular escala
                const scale = img.width / window.innerWidth;
                
                // Obter posição do elemento
                const rect = element.getBoundingClientRect();
                
                // Calcular área de recorte (500x500px centralizada no elemento)
                const cropSize = 500;
                let x = (rect.left + (rect.width / 2)) * scale - (cropSize / 2);
                let y = (rect.top + (rect.height / 2)) * scale - (cropSize / 2);
                
                // Ajustar para não sair dos limites da imagem
                x = Math.max(0, Math.min(x, img.width - cropSize));
                y = Math.max(0, Math.min(y, img.height - cropSize));
                
                // Criar canvas para recorte
                const canvas = document.createElement('canvas');
                canvas.width = cropSize;
                canvas.height = cropSize;
                const ctx = canvas.getContext('2d');
                
                // Desenhar área recortada
                ctx.drawImage(img, x, y, cropSize, cropSize, 0, 0, cropSize, cropSize);
                
                // Adicionar marcador de clique
                const clickXScaled = clickX * scale - x;
                const clickYScaled = clickY * scale - y;
                
                if (clickXScaled >= 0 && clickXScaled <= cropSize && 
                    clickYScaled >= 0 && clickYScaled <= cropSize) {
                    drawClickMarker(ctx, clickXScaled, clickYScaled);
                }
                
                // Adicionar borda ao elemento se visível
                const elementLeft = rect.left * scale - x;
                const elementTop = rect.top * scale - y;
                const elementWidth = rect.width * scale;
                const elementHeight = rect.height * scale;
                
                if (isElementVisibleInCrop(elementLeft, elementTop, elementWidth, elementHeight, cropSize)) {
                    drawElementHighlight(ctx, elementLeft, elementTop, elementWidth, elementHeight);
                }
                
                // Converter para base64
                const croppedScreenshot = canvas.toDataURL('image/png', 0.8);
                resolve(croppedScreenshot);
            };
            
            img.onerror = reject;
            img.src = screenshotData;
            
        } catch (error) {
            reject(error);
        }
    });
}

// Desenhar marcador de clique
function drawClickMarker(ctx, x, y) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 59, 59, 0.5)';
    ctx.fill();
    
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 59, 59, 0.8)';
    ctx.fill();
    
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fillStyle = 'white';
    ctx.fill();
    ctx.restore();
}

// Destacar elemento
function drawElementHighlight(ctx, x, y, width, height) {
    ctx.save();
    ctx.strokeStyle = '#4dabf7';
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(x, y, width, height);
    
    // Adicionar cantos destacados
    const cornerSize = 15;
    ctx.setLineDash([]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#4dabf7';
    
    // Canto superior esquerdo
    ctx.beginPath();
    ctx.moveTo(x, y + cornerSize);
    ctx.lineTo(x, y);
    ctx.lineTo(x + cornerSize, y);
    ctx.stroke();
    
    // Canto superior direito
    ctx.beginPath();
    ctx.moveTo(x + width - cornerSize, y);
    ctx.lineTo(x + width, y);
    ctx.lineTo(x + width, y + cornerSize);
    ctx.stroke();
    
    // Canto inferior esquerdo
    ctx.beginPath();
    ctx.moveTo(x, y + height - cornerSize);
    ctx.lineTo(x, y + height);
    ctx.lineTo(x + cornerSize, y + height);
    ctx.stroke();
    
    // Canto inferior direito
    ctx.beginPath();
    ctx.moveTo(x + width - cornerSize, y + height);
    ctx.lineTo(x + width, y + height);
    ctx.lineTo(x + width, y + height - cornerSize);
    ctx.stroke();
    ctx.restore();
}

// Verificar se elemento está visível na área recortada
function isElementVisibleInCrop(x, y, width, height, cropSize) {
    return !(x + width < 0 || x > cropSize || y + height < 0 || y > cropSize);
}