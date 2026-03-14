const PDFDocument = require('pdfkit');

class PDFService {
    /**
     * Generates a professional branded invoice PDF.
     * @param {Object} invoice - The invoice document from MongoDB.
     * @param {Object} company - The company configuration for branding.
     * @returns {Promise<Buffer>} - The generated PDF as a buffer.
     */
    static async generateInvoicePDF(invoice, company) {
        return new Promise((resolve, reject) => {
            const doc = new PDFDocument({ margin: 50 });
            let buffers = [];
            doc.on('data', buffers.push.bind(buffers));
            doc.on('end', () => {
                let pdfData = Buffer.concat(buffers);
                resolve(pdfData);
            });
            doc.on('error', reject);

            // --- Header & Branding ---
            if (company.companyLogo) {
                // Note: In a real app, you'd fetch the image from URL or local path
                // doc.image(company.companyLogo, 50, 45, { width: 50 });
            }

            doc.fillColor('#444444')
                .fontSize(20)
                .text(company.companyName, 110, 57)
                .fontSize(10)
                .text(company.companyEmail, 200, 65, { align: 'right' })
                .text(company.phoneNumber, 200, 80, { align: 'right' })
                .moveDown();

            // --- Invoice Title & Basic Details ---
            doc.fillColor('#000000')
                .fontSize(25)
                .text('INVOICE', 50, 160);

            doc.fontSize(10)
                .text(`Invoice Number: ${invoice.invoiceNumber}`, 50, 200)
                .text(`Date Issued: ${new Date(invoice.issueDate).toLocaleDateString()}`, 50, 215)
                .text(`Due Date: ${invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : 'Upon Receipt'}`, 50, 230)
                .moveDown();

            // --- Bill To ---
            doc.fontSize(12)
                .text('BILL TO:', 50, 260)
                .fontSize(10)
                .text(invoice.clientName || 'N/A', 50, 275)
                .moveDown();

            // --- Table Header ---
            const tableTop = 330;
            doc.font('Helvetica-Bold');
            this.generateTableRow(doc, tableTop, 'Description', 'Qty', 'Unit Price', 'Amount');
            this.generateHr(doc, tableTop + 20);
            doc.font('Helvetica');

            // --- Line Items ---
            let i = 0;
            invoice.lineItems.forEach(item => {
                const position = tableTop + 30 + (i * 30);
                this.generateTableRow(
                    doc,
                    position,
                    item.description,
                    item.quantity.toString(),
                    `₹${item.unitPrice.toLocaleString()}`,
                    `₹${item.amount.toLocaleString()}`
                );
                this.generateHr(doc, position + 20);
                i++;
            });

            // --- Totals ---
            const subtotalPosition = tableTop + 30 + (i * 30) + 10;
            const taxPosition = subtotalPosition + 20;
            const totalPosition = taxPosition + 25;

            doc.fontSize(10).font('Helvetica-Bold');
            doc.text('Subtotal', 400, subtotalPosition);
            doc.font('Helvetica').text(`₹${invoice.subtotal.toLocaleString()}`, 0, subtotalPosition, { align: 'right' });

            doc.font('Helvetica-Bold');
            doc.text(`Tax (${invoice.taxPercent}%)`, 400, taxPosition);
            doc.font('Helvetica').text(`₹${invoice.totalTax.toLocaleString()}`, 0, taxPosition, { align: 'right' });

            doc.fontSize(15).font('Helvetica-Bold');
            doc.text('Total', 400, totalPosition);
            doc.text(`₹${invoice.totalAmount.toLocaleString()}`, 0, totalPosition, { align: 'right' });

            // --- Footer ---
            doc.fontSize(10).font('Helvetica')
                .text('Thank you for your business!', 50, 700, { align: 'center', width: 500 });

            if (company.gstNumber) {
                doc.fontSize(8).text(`GSTIN: ${company.gstNumber}`, 50, 715, { align: 'center', width: 500 });
            }

            doc.end();
        });
    }

    static generateTableRow(doc, y, description, quantity, unitPrice, amount) {
        doc.fontSize(10)
            .text(description, 50, y, { width: 250 })
            .text(quantity, 320, y, { width: 50, align: 'right' })
            .text(unitPrice, 390, y, { width: 90, align: 'right' })
            .text(amount, 0, y, { align: 'right' });
    }

    static generateHr(doc, y) {
        doc.strokeColor('#aaaaaa')
            .lineWidth(1)
            .moveTo(50, y)
            .lineTo(550, y)
            .stroke();
    }
}

module.exports = PDFService;
