// Data Entry Page Logic

let cardTypes = [];

// Initialize the page
document.addEventListener('DOMContentLoaded', async () => {
    // Set today's date as default
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('distributedAt').value = today;

    // Load data
    await loadCardTypes();
    await loadInventory();

    // Set up form submission
    document.getElementById('entryForm').addEventListener('submit', handleSubmit);
});

// Load card types for selection grid
async function loadCardTypes() {
    try {
        const { data, error } = await db
            .from('inventory_summary')
            .select('*')
            .order('name');

        if (error) throw error;

        cardTypes = data;
        renderCardSelection(data);
    } catch (error) {
        showMessage('Error loading card types: ' + error.message, 'error');
    }
}

// Check if card is a flex fund (dollar-based, not quantity-based)
function isFlexFund(card) {
    return card.name.toLowerCase().includes('flex');
}

// Render card selection grid
function renderCardSelection(cards) {
    const container = document.getElementById('cardSelection');

    // Separate flex funds from regular cards
    const regularCards = cards.filter(c => !isFlexFund(c));
    const flexFunds = cards.filter(c => isFlexFund(c));

    let html = regularCards.map(card => {
        const isUnavailable = card.remaining <= 0;
        const isLow = card.remaining > 0 && card.remaining <= 5;

        return `
            <div class="card-select-item ${isUnavailable ? 'unavailable' : ''}" data-card-id="${card.id}">
                <h4>${escapeHtml(card.name)}</h4>
                <div class="available ${isLow ? 'low' : ''}">${card.remaining} available @ $${Number(card.card_value).toFixed(2)}</div>
                <input type="number"
                       id="qty_${card.id}"
                       min="0"
                       max="${card.remaining}"
                       value="0"
                       ${isUnavailable ? 'disabled' : ''}
                       onchange="updateCardHighlight(this, ${card.id})">
            </div>
        `;
    }).join('');

    // Add flex funds section if any exist
    if (flexFunds.length > 0) {
        html += `<div class="flex-funds-section">`;
        html += flexFunds.map(card => {
            const isUnavailable = card.remaining <= 0;
            return `
                <div class="card-select-item flex-fund ${isUnavailable ? 'unavailable' : ''}" data-card-id="${card.id}">
                    <h4>${escapeHtml(card.name)}</h4>
                    <div class="available">$${Number(card.remaining).toLocaleString()} available</div>
                    <div class="flex-input-group">
                        <label>Amount Spent</label>
                        <div class="amount-input">
                            <span class="dollar-sign">$</span>
                            <input type="number"
                                   id="qty_${card.id}"
                                   min="0"
                                   max="${card.remaining}"
                                   step="0.01"
                                   value=""
                                   placeholder="0.00"
                                   ${isUnavailable ? 'disabled' : ''}
                                   onchange="updateCardHighlight(this, ${card.id})">
                        </div>
                    </div>
                    <div class="flex-input-group">
                        <label>Items Purchased *</label>
                        <input type="text"
                               id="items_${card.id}"
                               placeholder="e.g., Gas, groceries, supplies"
                               ${isUnavailable ? 'disabled' : ''}>
                    </div>
                </div>
            `;
        }).join('');
        html += `</div>`;
    }

    container.innerHTML = html;
}

// Highlight cards with quantity > 0
function updateCardHighlight(input, cardId) {
    const item = input.closest('.card-select-item');
    if (parseInt(input.value) > 0) {
        item.classList.add('has-quantity');
    } else {
        item.classList.remove('has-quantity');
    }
}

// Load and display inventory
async function loadInventory() {
    try {
        const { data, error } = await db
            .from('inventory_summary')
            .select('*')
            .order('name');

        if (error) throw error;

        const inventoryDiv = document.getElementById('inventory');

        if (data.length === 0) {
            inventoryDiv.innerHTML = '<p>No inventory data available.</p>';
            return;
        }

        // Calculate totals
        const totalInitialValue = data.reduce((sum, c) => sum + Number(c.initial_value || 0), 0);
        const totalDistributedValue = data.reduce((sum, c) => sum + Number(c.distributed_value || 0), 0);
        const totalRemainingValue = data.reduce((sum, c) => sum + Number(c.remaining_value || 0), 0);

        inventoryDiv.innerHTML = data.map(card => {
            const isFlexFundCard = isFlexFund(card);
            let statusClass = '';

            if (isFlexFundCard) {
                // For flex funds, warning at $5000, low at $0
                if (card.remaining <= 0) {
                    statusClass = 'low';
                } else if (card.remaining <= 5000) {
                    statusClass = 'warning';
                }
            } else {
                if (card.remaining <= 0) {
                    statusClass = 'low';
                } else if (card.remaining <= 5) {
                    statusClass = 'warning';
                }
            }

            if (isFlexFundCard) {
                return `
                    <div class="inventory-card flex-fund-card clickable ${statusClass}" onclick="showDistributions(${card.id}, '${escapeHtml(card.name).replace(/'/g, "\\'")}')">
                        <h3>${escapeHtml(card.name)}</h3>
                        <div class="count">$${Number(card.remaining).toLocaleString()}</div>
                        <div class="details">$${Number(card.distributed_value || 0).toLocaleString()} spent</div>
                        <div class="value">of $${Number(card.initial_value || 0).toLocaleString()} total</div>
                    </div>
                `;
            }

            return `
                <div class="inventory-card clickable ${statusClass}" onclick="showDistributions(${card.id}, '${escapeHtml(card.name).replace(/'/g, "\\'")}')">
                    <h3>${escapeHtml(card.name)}</h3>
                    <div class="count">${card.remaining}</div>
                    <div class="details">${card.remaining} of ${card.initial_count} @ $${Number(card.card_value).toFixed(2)} each</div>
                    <div class="value">$${Number(card.remaining_value || 0).toFixed(2)} remaining</div>
                </div>
            `;
        }).join('') + `
            <div class="inventory-card total">
                <h3>TOTAL</h3>
                <div class="count">$${totalRemainingValue.toFixed(2)}</div>
                <div class="details">$${totalDistributedValue.toFixed(2)} distributed</div>
                <div class="value">of $${totalInitialValue.toFixed(2)} initial</div>
            </div>
        `;
    } catch (error) {
        document.getElementById('inventory').innerHTML =
            '<p class="error">Error loading inventory</p>';
        console.error('Error loading inventory:', error);
    }
}

// Handle form submission
async function handleSubmit(e) {
    e.preventDefault();

    const submitBtn = document.getElementById('submitBtn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving...';

    const recipientName = document.getElementById('recipientName').value.trim();
    const recipientUid = document.getElementById('recipientUid').value.trim();
    const distributedAt = document.getElementById('distributedAt').value;
    const notes = document.getElementById('notes').value.trim() || null;

    // Collect all cards with quantity > 0
    const distributions = [];
    for (const card of cardTypes) {
        const qtyInput = document.getElementById(`qty_${card.id}`);
        const isFlexFundCard = isFlexFund(card);

        // For flex funds, parse as float; for regular cards, parse as int
        const qty = isFlexFundCard
            ? parseFloat(qtyInput.value) || 0
            : parseInt(qtyInput.value) || 0;

        if (qty > 0) {
            if (qty > card.remaining) {
                showMessage(`Not enough ${card.name}. Only ${isFlexFundCard ? '$' + card.remaining.toLocaleString() : card.remaining} remaining.`, 'error');
                submitBtn.disabled = false;
                submitBtn.textContent = 'Record Distribution';
                return;
            }

            // For flex funds, require items purchased
            let itemNotes = notes;
            if (isFlexFundCard) {
                const itemsInput = document.getElementById(`items_${card.id}`);
                const items = itemsInput ? itemsInput.value.trim() : '';
                if (!items) {
                    showMessage(`Please enter items purchased for ${card.name}.`, 'error');
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Record Distribution';
                    return;
                }
                itemNotes = `Items: ${items}${notes ? ' | ' + notes : ''}`;
            }

            distributions.push({
                recipient_name: recipientName,
                recipient_uid: recipientUid,
                card_type_id: card.id,
                quantity: qty,
                distributed_at: distributedAt,
                notes: itemNotes
            });
        }
    }

    if (distributions.length === 0) {
        showMessage('Please select at least one card to distribute.', 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Record Distribution';
        return;
    }

    try {
        // Insert all distribution records
        const { error } = await db
            .from('distributions')
            .insert(distributions);

        if (error) throw error;

        const totalCards = distributions.reduce((sum, d) => sum + d.quantity, 0);
        showMessage(`Distribution recorded! ${totalCards} card(s) given to ${recipientName}.`, 'success');

        // Reset form (keep date)
        document.getElementById('recipientName').value = '';
        document.getElementById('recipientUid').value = '';
        document.getElementById('notes').value = '';

        // Reset all quantity inputs
        cardTypes.forEach(card => {
            const input = document.getElementById(`qty_${card.id}`);
            if (input) {
                input.value = isFlexFund(card) ? '' : '0';
                input.closest('.card-select-item').classList.remove('has-quantity');
            }
            // Reset items input for flex funds
            const itemsInput = document.getElementById(`items_${card.id}`);
            if (itemsInput) {
                itemsInput.value = '';
            }
        });

        // Refresh inventory and card selection
        await loadCardTypes();
        await loadInventory();
    } catch (error) {
        showMessage('Error: ' + error.message, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Record Distribution';
    }
}

// Show message helper
function showMessage(text, type) {
    const messageDiv = document.getElementById('message');
    messageDiv.textContent = text;
    messageDiv.className = `message show ${type}`;

    // Auto-hide success messages
    if (type === 'success') {
        setTimeout(() => {
            messageDiv.className = 'message';
        }, 5000);
    }
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Show distributions for a specific card type
async function showDistributions(cardId, cardName) {
    const modal = document.getElementById('distributionModal');
    const modalTitle = document.getElementById('modalTitle');
    const modalBody = document.getElementById('modalBody');

    modalTitle.textContent = `${cardName} - Distribution History`;
    modalBody.innerHTML = '<div class="loading">Loading...</div>';
    modal.classList.add('show');

    try {
        const { data, error } = await db
            .from('distributions')
            .select('*')
            .eq('card_type_id', cardId)
            .order('distributed_at', { ascending: false });

        if (error) throw error;

        if (data.length === 0) {
            modalBody.innerHTML = '<div class="no-records">No distributions recorded yet.</div>';
            return;
        }

        const totalQty = data.reduce((sum, d) => sum + d.quantity, 0);

        modalBody.innerHTML = `
            <p style="margin-bottom: 15px; color: #7f8c8d;"><strong>${totalQty}</strong> distributed to <strong>${data.length}</strong> recipients</p>
            <div class="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Recipient</th>
                            <th>UID</th>
                            <th>Qty</th>
                            <th>Notes</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${data.map(d => `
                            <tr>
                                <td>${formatDate(d.distributed_at)}</td>
                                <td>${escapeHtml(d.recipient_name)}</td>
                                <td>${escapeHtml(d.recipient_uid)}</td>
                                <td>${d.quantity}</td>
                                <td>${escapeHtml(d.notes || '-')}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    } catch (error) {
        modalBody.innerHTML = `<div class="error">Error loading distributions: ${error.message}</div>`;
    }
}

// Close modal
function closeModal() {
    document.getElementById('distributionModal').classList.remove('show');
}

// Close modal when clicking outside
document.addEventListener('click', (e) => {
    const modal = document.getElementById('distributionModal');
    if (e.target === modal) {
        closeModal();
    }
});

// Format date helper
function formatDate(dateStr) {
    if (!dateStr) return '-';
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}
