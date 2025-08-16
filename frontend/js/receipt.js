// Receipt Generation System
class ReceiptGenerator {
    constructor() {
        this.template = this.getReceiptTemplate();
    }

    // Generate receipt for a sale
    async generateReceipt(saleData, storeData) {
        const receipt = {
            receiptNumber: saleData.receiptNumber || await this.generateReceiptNumber(storeData._id),
            store: storeData,
            sale: saleData,
            timestamp: new Date(),
            items: saleData.items || [],
            totals: this.calculateTotals(saleData.items, storeData.settings.taxRate)
        };

        return this.formatReceipt(receipt);
    }

    // Generate unique receipt number
    async generateReceiptNumber(storeId) {
        try {
            const response = await API.request(`/stores/${storeId}/generate-receipt`, {
                method: 'POST'
            });
            return response.data.receiptNumber;
        } catch (error) {
            console.error('Failed to generate receipt number:', error);
            // Fallback to local generation
            return `RCP${Date.now()}`;
        }
    }

    // Calculate totals including tax
    calculateTotals(items, taxRate = 0.125) {
        const subtotal = items.reduce((sum, item) => {
            return sum + (item.price * item.quantity);
        }, 0);

        const tax = subtotal * taxRate;
        const total = subtotal + tax;

        return {
            subtotal: subtotal,
            tax: tax,
            taxRate: taxRate,
            total: total
        };
    }

    // Format receipt for display/printing
    formatReceipt(receipt) {
        const { store, sale, items, totals, receiptNumber, timestamp } = receipt;

        return `
            <div class="receipt" id="receipt-${receiptNumber}">
                <div class="receipt-header">
                    <div class="store-info">
                        <h2>${store.name}</h2>
                        <p>${store.fullAddress}</p>
                        <p>Phone: ${store.contact.phone || 'N/A'}</p>
                        <p>Email: ${store.contact.email || 'N/A'}</p>
                    </div>
                    <div class="receipt-details">
                        <p><strong>Receipt #:</strong> ${receiptNumber}</p>
                        <p><strong>Date:</strong> ${Utils.formatDate(timestamp, 'DD/MM/YYYY HH:mm')}</p>
                        <p><strong>Cashier:</strong> ${sale.cashier?.firstName} ${sale.cashier?.lastName}</p>
                        ${sale.customer ? `<p><strong>Customer:</strong> ${sale.customer.name}</p>` : ''}
                    </div>
                </div>

                <div class="receipt-divider"></div>

                <div class="receipt-items">
                    <table class="items-table">
                        <thead>
                            <tr>
                                <th>Item</th>
                                <th>Qty</th>
                                <th>Price</th>
                                <th>Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${items.map(item => `
                                <tr>
                                    <td>
                                        <div class="item-name">${item.product?.name || item.name}</div>
                                        ${item.product?.batch ? `<small>Batch: ${item.product.batch}</small>` : ''}
                                    </td>
                                    <td>${item.quantity}</td>
                                    <td>${Utils.formatCurrency(item.price)}</td>
                                    <td>${Utils.formatCurrency(item.price * item.quantity)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>

                <div class="receipt-divider"></div>

                <div class="receipt-totals">
                    <div class="total-row">
                        <span>Subtotal:</span>
                        <span>${Utils.formatCurrency(totals.subtotal)}</span>
                    </div>
                    <div class="total-row">
                        <span>VAT (${(totals.taxRate * 100).toFixed(1)}%):</span>
                        <span>${Utils.formatCurrency(totals.tax)}</span>
                    </div>
                    <div class="total-row total-final">
                        <span><strong>Total:</strong></span>
                        <span><strong>${Utils.formatCurrency(totals.total)}</strong></span>
                    </div>
                </div>

                <div class="receipt-divider"></div>

                <div class="receipt-payment">
                    <div class="payment-row">
                        <span>Payment Method:</span>
                        <span>${Utils.capitalize(sale.paymentMethod || 'cash')}</span>
                    </div>
                    ${sale.amountPaid ? `
                        <div class="payment-row">
                            <span>Amount Paid:</span>
                            <span>${Utils.formatCurrency(sale.amountPaid)}</span>
                        </div>
                    ` : ''}
                    ${sale.change ? `
                        <div class="payment-row">
                            <span>Change:</span>
                            <span>${Utils.formatCurrency(sale.change)}</span>
                        </div>
                    ` : ''}
                </div>

                <div class="receipt-footer">
                    <p>Thank you for your business!</p>
                    <p>Please keep this receipt for your records</p>
                    ${store.settings.returnPolicy ? `<p><small>${store.settings.returnPolicy}</small></p>` : ''}
                </div>
            </div>
        `;
    }

    // Print receipt
    printReceipt(receiptHtml) {
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Receipt</title>
                <style>
                    ${this.getReceiptStyles()}
                </style>
            </head>
            <body>
                ${receiptHtml}
                <script>
                    window.onload = function() {
                        window.print();
                        window.onafterprint = function() {
                            window.close();
                        };
                    };
                </script>
            </body>
            </html>
        `);
        printWindow.document.close();
    }

    // Get receipt styles for printing
    getReceiptStyles() {
        return `
            body {
                font-family: 'Courier New', monospace;
                margin: 0;
                padding: 20px;
                background: white;
            }
            
            .receipt {
                max-width: 300px;
                margin: 0 auto;
                background: white;
                padding: 0;
            }
            
            .receipt-header {
                text-align: center;
                margin-bottom: 20px;
            }
            
            .store-info h2 {
                margin: 0 0 10px 0;
                font-size: 18px;
                font-weight: bold;
            }
            
            .store-info p, .receipt-details p {
                margin: 2px 0;
                font-size: 12px;
            }
            
            .receipt-divider {
                border-top: 1px dashed #000;
                margin: 10px 0;
            }
            
            .items-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 11px;
            }
            
            .items-table th {
                border-bottom: 1px solid #000;
                padding: 5px 2px;
                text-align: left;
                font-weight: bold;
            }
            
            .items-table td {
                padding: 3px 2px;
                border-bottom: 1px dotted #ccc;
            }
            
            .items-table th:last-child,
            .items-table td:last-child {
                text-align: right;
            }
            
            .item-name {
                font-weight: bold;
            }
            
            .receipt-totals {
                margin: 10px 0;
            }
            
            .total-row {
                display: flex;
                justify-content: space-between;
                margin: 3px 0;
                font-size: 12px;
            }
            
            .total-final {
                border-top: 1px solid #000;
                padding-top: 5px;
                margin-top: 5px;
                font-size: 14px;
            }
            
            .receipt-payment {
                margin: 10px 0;
            }
            
            .payment-row {
                display: flex;
                justify-content: space-between;
                margin: 3px 0;
                font-size: 12px;
            }
            
            .receipt-footer {
                text-align: center;
                margin-top: 20px;
                font-size: 11px;
            }
            
            .receipt-footer p {
                margin: 5px 0;
            }
            
            @media print {
                body { margin: 0; padding: 0; }
                .receipt { max-width: none; }
            }
        `;
    }

    // Show receipt preview modal
    showReceiptPreview(receiptHtml, saleData) {
        const modalContent = `
            <div class="receipt-preview">
                ${receiptHtml}
            </div>
            <div class="receipt-actions">
                <button class="btn btn-primary" onclick="receiptGenerator.printReceipt(\`${receiptHtml.replace(/`/g, '\\`')}\`)">
                    <i class="fas fa-print"></i> Print Receipt
                </button>
                <button class="btn btn-secondary" onclick="receiptGenerator.downloadReceipt('${saleData.receiptNumber}', \`${receiptHtml.replace(/`/g, '\\`')}\`)">
                    <i class="fas fa-download"></i> Download PDF
                </button>
                <button class="btn btn-info" onclick="receiptGenerator.emailReceipt('${saleData.receiptNumber}', \`${receiptHtml.replace(/`/g, '\\`')}\`)">
                    <i class="fas fa-envelope"></i> Email Receipt
                </button>
            </div>
        `;

        showModal('Receipt Preview', modalContent, {
            showFooter: false
        });
    }

    // Download receipt as PDF (simplified version)
    downloadReceipt(receiptNumber, receiptHtml) {
        const printContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Receipt ${receiptNumber}</title>
                <style>${this.getReceiptStyles()}</style>
            </head>
            <body>${receiptHtml}</body>
            </html>
        `;

        Utils.downloadFile(printContent, `receipt-${receiptNumber}.html`, 'text/html');
        showToast('Receipt downloaded successfully', 'success');
    }

    // Email receipt (placeholder - would integrate with email service)
    emailReceipt(receiptNumber, receiptHtml) {
        showToast('Email functionality would be implemented with email service integration', 'info');
        // In a real implementation, this would send the receipt via email
    }
}

// Tally/Counting System for Inventory
class TallySystem {
    constructor() {
        this.currentTally = {};
        this.tallyHistory = [];
    }

    // Start new tally session
    startTally(productId, expectedQuantity = null) {
        this.currentTally = {
            productId: productId,
            expectedQuantity: expectedQuantity,
            actualQuantity: 0,
            startTime: new Date(),
            tallies: [],
            status: 'in_progress'
        };

        return this.currentTally;
    }

    // Add tally count
    addTally(quantity = 1) {
        if (!this.currentTally.productId) {
            throw new Error('No active tally session');
        }

        this.currentTally.actualQuantity += quantity;
        this.currentTally.tallies.push({
            quantity: quantity,
            timestamp: new Date()
        });

        return this.currentTally.actualQuantity;
    }

    // Subtract tally count
    subtractTally(quantity = 1) {
        if (!this.currentTally.productId) {
            throw new Error('No active tally session');
        }

        this.currentTally.actualQuantity = Math.max(0, this.currentTally.actualQuantity - quantity);
        this.currentTally.tallies.push({
            quantity: -quantity,
            timestamp: new Date()
        });

        return this.currentTally.actualQuantity;
    }

    // Complete tally session
    completeTally() {
        if (!this.currentTally.productId) {
            throw new Error('No active tally session');
        }

        this.currentTally.endTime = new Date();
        this.currentTally.status = 'completed';
        this.currentTally.variance = this.currentTally.expectedQuantity ? 
            this.currentTally.actualQuantity - this.currentTally.expectedQuantity : 0;

        // Save to history
        this.tallyHistory.push({ ...this.currentTally });

        // Update product stock if needed
        this.updateProductStock(this.currentTally.productId, this.currentTally.actualQuantity);

        const result = { ...this.currentTally };
        this.currentTally = {};
        
        return result;
    }

    // Cancel current tally
    cancelTally() {
        this.currentTally = {};
    }

    // Update product stock based on tally
    async updateProductStock(productId, actualQuantity) {
        try {
            await API.request(`/products/${productId}/stock`, {
                method: 'PATCH',
                body: JSON.stringify({
                    quantity: actualQuantity,
                    type: 'tally_update',
                    notes: 'Stock updated from tally count'
                })
            });

            showToast('Product stock updated successfully', 'success');
        } catch (error) {
            console.error('Failed to update product stock:', error);
            showToast('Failed to update product stock', 'error');
        }
    }

    // Get tally history
    getTallyHistory(limit = 50) {
        return this.tallyHistory.slice(-limit);
    }

    // Generate tally report
    generateTallyReport(tallyData) {
        const variance = tallyData.variance || 0;
        const variancePercentage = tallyData.expectedQuantity ? 
            ((variance / tallyData.expectedQuantity) * 100).toFixed(2) : 0;

        return `
            <div class="tally-report">
                <h3>Tally Report</h3>
                <div class="tally-summary">
                    <div class="summary-item">
                        <label>Product ID:</label>
                        <span>${tallyData.productId}</span>
                    </div>
                    <div class="summary-item">
                        <label>Expected Quantity:</label>
                        <span>${tallyData.expectedQuantity || 'N/A'}</span>
                    </div>
                    <div class="summary-item">
                        <label>Actual Quantity:</label>
                        <span>${tallyData.actualQuantity}</span>
                    </div>
                    <div class="summary-item">
                        <label>Variance:</label>
                        <span class="${variance >= 0 ? 'positive' : 'negative'}">${variance} (${variancePercentage}%)</span>
                    </div>
                    <div class="summary-item">
                        <label>Duration:</label>
                        <span>${this.calculateDuration(tallyData.startTime, tallyData.endTime)}</span>
                    </div>
                </div>
                <div class="tally-details">
                    <h4>Tally History</h4>
                    <table class="tally-table">
                        <thead>
                            <tr>
                                <th>Time</th>
                                <th>Change</th>
                                <th>Running Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${tallyData.tallies.map((tally, index) => {
                                const runningTotal = tallyData.tallies.slice(0, index + 1)
                                    .reduce((sum, t) => sum + t.quantity, 0);
                                return `
                                    <tr>
                                        <td>${Utils.formatDate(tally.timestamp, 'HH:mm:ss')}</td>
                                        <td class="${tally.quantity >= 0 ? 'positive' : 'negative'}">
                                            ${tally.quantity >= 0 ? '+' : ''}${tally.quantity}
                                        </td>
                                        <td>${runningTotal}</td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // Calculate duration between two dates
    calculateDuration(startTime, endTime) {
        const duration = new Date(endTime) - new Date(startTime);
        const minutes = Math.floor(duration / 60000);
        const seconds = Math.floor((duration % 60000) / 1000);
        return `${minutes}m ${seconds}s`;
    }
}

// Initialize systems
const receiptGenerator = new ReceiptGenerator();
const tallySystem = new TallySystem();

// Export to global scope
window.receiptGenerator = receiptGenerator;
window.tallySystem = tallySystem;
window.ReceiptGenerator = ReceiptGenerator;
window.TallySystem = TallySystem;
