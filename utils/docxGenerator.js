// Gerar documento DOCX
async function generateDocx(steps, processName) {
    try {
        // Carregar biblioteca docx
        const script = document.createElement('script');
        script.src = 'https://unpkg.com/docx@8.0.0/build/index.js';
        script.crossOrigin = 'anonymous';
        
        script.onload = async function() {
            await createDocument(steps, processName);
        };
        
        document.head.appendChild(script);
    } catch (error) {
        console.error('Erro ao gerar DOCX:', error);
        alert('Erro ao gerar documento. Verifique o console para detalhes.');
    }
}

async function createDocument(steps, processName) {
    const { Document, Paragraph, TextRun, HeadingLevel, ImageRun, Table, TableRow, TableCell, WidthType } = window.docx;
    
    // Criar documento
    const doc = new Document({
        sections: [{
            properties: {},
            children: [
                // Título
                new Paragraph({
                    text: processName,
                    heading: HeadingLevel.TITLE,
                    spacing: { after: 400 }
                }),
                
                // Informações gerais
                new Paragraph({
                    children: [
                        new TextRun({
                            text: `Gerado em: ${new Date().toLocaleString()}`,
                            bold: true
                        })
                    ]
                }),
                
                new Paragraph({
                    children: [
                        new TextRun({
                            text: `URL: ${steps[0]?.url || window.location.href}`,
                            bold: true
                        })
                    ],
                    spacing: { after: 400 }
                }),
            ]
        }]
    });
    
    // Adicionar cada passo
    steps.forEach((step, index) => {
        doc.addSection({
            properties: {
                page: {
                    margin: {
                        top: 1000,
                        right: 1000,
                        bottom: 1000,
                        left: 1000
                    }
                }
            },
            children: [
                // Número do passo
                new Paragraph({
                    text: `Passo ${step.stepNumber}`,
                    heading: HeadingLevel.HEADING_2,
                    spacing: { before: 600, after: 300 }
                }),
                
                // Descrição da ação
                new Paragraph({
                    children: [
                        new TextRun({
                            text: 'Ação: ',
                            bold: true
                        }),
                        new TextRun(step.action)
                    ],
                    spacing: { after: 200 }
                }),
                
                // Tipo do elemento
                new Paragraph({
                    children: [
                        new TextRun({
                            text: 'Tipo de Elemento: ',
                            bold: true
                        }),
                        new TextRun(step.elementType)
                    ],
                    spacing: { after: 200 }
                }),
                
                // XPath
                new Paragraph({
                    children: [
                        new TextRun({
                            text: 'XPath: ',
                            bold: true
                        }),
                        new TextRun({
                            text: step.xpath,
                            font: 'Consolas',
                            size: 20
                        })
                    ],
                    spacing: { after: 200 }
                }),
                
                // Texto do elemento
                new Paragraph({
                    children: [
                        new TextRun({
                            text: 'Texto: ',
                            bold: true
                        }),
                        new TextRun(step.elementText)
                    ],
                    spacing: { after: 200 }
                }),
                
                // Screenshot
                new Paragraph({
                    text: 'Screenshot:',
                    bold: true,
                    spacing: { after: 200 }
                }),
                
                // Imagem (convertida de base64 para Uint8Array)
                new Paragraph({
                    children: [
                        ImageRun.fromBase64(step.screenshot.split(',')[1], {
                            transformation: {
                                width: 400,
                                height: 400
                            }
                        })
                    ],
                    alignment: 'center',
                    spacing: { after: 400 }
                })
            ]
        });
    });
    
    // Adicionar sumário no início
    doc.sections[0].children.push(
        new Paragraph({
            text: 'Sumário de Passos',
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 }
        })
    );
    
    // Tabela de sumário
    const table = new Table({
        rows: [
            new TableRow({
                children: [
                    new TableCell({ children: [new Paragraph('Passo')], width: { size: 1000, type: WidthType.DXA } }),
                    new TableCell({ children: [new Paragraph('Ação')], width: { size: 6000, type: WidthType.DXA } }),
                    new TableCell({ children: [new Paragraph('Elemento')], width: { size: 2000, type: WidthType.DXA } })
                ]
            }),
            ...steps.map(step => new TableRow({
                children: [
                    new TableCell({ children: [new Paragraph(step.stepNumber.toString())] }),
                    new TableCell({ children: [new Paragraph(step.action)] }),
                    new TableCell({ children: [new Paragraph(step.elementType)] })
                ]
            }))
        ],
        width: { size: 10000, type: WidthType.DXA }
    });
    
    doc.sections[0].children.push(table);
    doc.sections[0].children.push(new Paragraph({ text: '', spacing: { after: 400 } }));
    
    // Gerar e baixar o arquivo
    const blob = await window.docx.Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${processName.replace(/[^a-z0-9]/gi, '_')}.docx`;
    link.click();
    
    // Limpar
    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 100);
    
    // Limpar storage após exportação
    chrome.storage.local.set({ steps: [], isRecording: false });
}