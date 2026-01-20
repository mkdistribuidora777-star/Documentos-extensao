// Função para gerar XPath absoluto
function getAbsoluteXPath(element) {
    if (!element) return '';
    if (element.id) return `//*[@id="${element.id}"]`;
    
    const parts = [];
    while (element && element.nodeType === Node.ELEMENT_NODE) {
        let index = 0;
        let sibling = element.previousSibling;
        
        while (sibling) {
            if (sibling.nodeType === Node.ELEMENT_NODE && sibling.tagName === element.tagName) {
                index++;
            }
            sibling = sibling.previousSibling;
        }
        
        const tagName = element.tagName.toLowerCase();
        const part = index > 0 ? `${tagName}[${index + 1}]` : tagName;
        parts.unshift(part);
        
        element = element.parentNode;
    }
    
    return parts.length ? `/${parts.join('/')}` : '';
}

// Função para gerar XPath relativo
function getRelativeXPath(element) {
    if (!element) return '';
    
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
        const selector = `${element.tagName.toLowerCase()}.${classes.join('.')}`;
        const similar = document.querySelectorAll(selector);
        if (similar.length === 1) {
            return `//${selector.replace(/\./g, '[@class="').replace(/\s+/g, '" and @class="')}"]`;
        }
    }
    
    // Usar texto para elementos com texto único
    const text = getElementText(element);
    if (text && text.trim()) {
        const escapedText = text.trim().replace(/"/g, '\\"');
        const xpath = `//${element.tagName.toLowerCase()}[text()="${escapedText}"]`;
        const similar = document.evaluate(xpath, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
        if (similar.snapshotLength === 1) {
            return xpath;
        }
    }
    
    // Fallback para XPath absoluto
    return getAbsoluteXPath(element);
}

// Extrair texto visível do elemento
function getElementText(element) {
    if (!element) return '';
    
    // Para inputs, textareas e selects
    if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
        return element.value || element.placeholder || '';
    }
    
    if (element.tagName === 'SELECT') {
        return element.options[element.selectedIndex]?.text || '';
    }
    
    // Para outros elementos, pegar texto visível
    const text = element.textContent || element.innerText || '';
    const cleanText = text.replace(/\s+/g, ' ').trim();
    
    // Limitar tamanho
    return cleanText.length > 100 ? cleanText.substring(0, 100) + '...' : cleanText;
}