import { OrderBowlItem, Order } from '../types/order';
import { getAllInventory, updateInventoryStock, saveOrder, getAllPreOrders, savePreOrder } from './db';

/**
 * Deduct inventory for all items in an order
 */
export async function deductInventoryForOrder(order: Order): Promise<void> {
  const currentInventory = await getAllInventory();
  const inventoryMap = new Map(currentInventory.map(i => [i.itemId, i]));

  for (const item of order.items) {
    const inv = inventoryMap.get(item.itemId);
    if (!inv) continue;

    // Determine quantity to deduct:
    // If digital scale / custom grams was used, deduct customGrams.
    // Otherwise deduct servingSize * qty.
    const serving = item.servingSize && item.servingSize > 0 ? item.servingSize : (inv.unit === 'ml' ? 35 : 50);
    const qtyToDeduct = item.customGrams ? item.customGrams : (item.qty * serving);
    const newStock = Math.max(0, inv.currentStock - qtyToDeduct);

    await updateInventoryStock(
      item.itemId,
      newStock,
      'sale',
      -qtyToDeduct,
      item.name,
      order.id,
      `Sale: ${order.bowlType === 'preset' ? order.presetBowlName || 'Preset Bowl' : 'Custom Bowl'}`
    );

    // Update local map so multiple deductions of same item in one bowl work correctly
    inv.currentStock = newStock;
  }
}

/**
 * Reverses an order's inventory deductions and marks the order as cancelled
 */
export async function undoOrder(order: Order): Promise<void> {
  if (order.status === 'cancelled_undo') return;

  const currentInventory = await getAllInventory();
  const inventoryMap = new Map(currentInventory.map(i => [i.itemId, i]));

  for (const item of order.items) {
    const inv = inventoryMap.get(item.itemId);
    if (!inv) continue;

    const serving = item.servingSize && item.servingSize > 0 ? item.servingSize : (inv.unit === 'ml' ? 35 : 50);
    const qtyToRestore = item.customGrams ? item.customGrams : (item.qty * serving);
    const newStock = inv.currentStock + qtyToRestore;

    await updateInventoryStock(
      item.itemId,
      newStock,
      'undo_order',
      qtyToRestore,
      item.name,
      order.id,
      `Undo Order: ${order.id}`
    );

    inv.currentStock = newStock;
  }

  // Update order status in DB
  const updatedOrder: Order = {
    ...order,
    status: 'cancelled_undo',
    notes: `${order.notes || ''} [UNDONE on ${new Date().toLocaleTimeString()}]`.trim(),
  };
  await saveOrder(updatedOrder);

  // If this was a pre-order pickup, restore its status back to 'Ready'
  if (order.id.startsWith('ORD-PRE-') || order.notes?.includes('Pre-Order ID:')) {
    try {
      const allPreOrders = await getAllPreOrders();
      const match = allPreOrders.find(p =>
        (order.notes && order.notes.includes(p.id)) ||
        (p.orderStatus === 'Delivered' && (order.customerTag?.includes(p.customerName) || order.presetBowlName === p.bowlSummary))
      );
      if (match && match.orderStatus === 'Delivered') {
        await savePreOrder({
          ...match,
          orderStatus: 'Ready',
        });
      }
    } catch (e) {
      console.warn('Could not revert linked pre-order status:', e);
    }
  }
}
