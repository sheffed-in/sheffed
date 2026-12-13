import React, { useState } from 'react';
import { PreOrder, PreOrderStatus } from '../../types/order';
import { Badge } from '../common/Badge';
import { Check, CheckCircle2, Clock, Phone, AlertCircle } from 'lucide-react';

interface PreOrderListProps {
  preOrders: PreOrder[];
  onUpdateStatus: (preOrder: PreOrder, newStatus: PreOrderStatus) => void;
  onDeliverAndDeduct: (preOrder: PreOrder) => void;
}

export const PreOrderList: React.FC<PreOrderListProps> = ({
  preOrders,
  onUpdateStatus,
  onDeliverAndDeduct,
}) => {
  const [filter, setFilter] = useState<PreOrderStatus | 'All'>('All');

  const filteredOrders = filter === 'All'
    ? preOrders
    : preOrders.filter(o => o.orderStatus === filter);

  const getStatusBadge = (status: PreOrderStatus) => {
    switch (status) {
      case 'Pending':
        return <Badge variant="amber" size="sm">Pending Prep</Badge>;
      case 'Ready':
        return <Badge variant="blue" size="sm">Ready for Pickup</Badge>;
      case 'Delivered':
        return <Badge variant="green" size="sm">Delivered & Settled</Badge>;
      case 'Cancelled':
        return <Badge variant="red" size="sm">Cancelled</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {(['All', 'Pending', 'Ready', 'Delivered'] as const).map(tab => {
          const count = tab === 'All'
            ? preOrders.length
            : preOrders.filter(o => o.orderStatus === tab).length;
          const isActive = filter === tab;

          return (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all ${
                isActive
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span>{tab}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                isActive ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-600'
              }`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Orders Grid/List */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-slate-400">
          <Clock className="w-8 h-8 mx-auto mb-1.5 text-slate-300" />
          <p className="font-semibold text-slate-600 text-sm">No pre-orders found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredOrders.map(order => {
            const isPending = order.orderStatus === 'Pending';
            const isReady = order.orderStatus === 'Ready';
            const isDelivered = order.orderStatus === 'Delivered';

            return (
              <div
                key={order.id}
                className={`p-4 rounded-2xl border transition-all ${
                  isDelivered
                    ? 'bg-slate-50/70 border-slate-200 opacity-75'
                    : isReady
                    ? 'bg-blue-50/40 border-blue-200 shadow-xs ring-1 ring-blue-300/40'
                    : 'bg-white border-slate-200 shadow-xs'
                }`}
              >
                {/* Header: Customer & Status */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <h4 className="font-extrabold text-slate-900 text-base flex items-center gap-1.5">
                      <span>{order.customerName}</span>
                    </h4>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 flex-wrap">
                      <span className="flex items-center gap-1 font-semibold text-slate-700">
                        <Clock className="w-3.5 h-3.5 text-emerald-600" />
                        {order.pickupDate ? `${order.pickupDate} • ` : ''}{order.pickupTime}
                      </span>
                      {order.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          {order.phone}
                        </span>
                      )}
                    </div>
                  </div>

                  <div>{getStatusBadge(order.orderStatus)}</div>
                </div>

                {/* Bowl description */}
                <div className="p-2.5 bg-slate-50 rounded-xl mb-3 border border-slate-100">
                  <div className="font-bold text-xs text-slate-800 mb-1">
                    🥣 {order.bowlSummary}
                  </div>
                  <div className="text-[11px] text-slate-500 line-clamp-2">
                    {order.items.map(i => `${i.name} (${i.qty})`).join(', ')}
                  </div>
                </div>

                {/* Macro pill & price */}
                <div className="flex items-center justify-between text-xs mb-3">
                  <div className="font-extrabold text-slate-900 text-base">
                    ₹{order.totalPrice}
                    <span className="text-[11px] font-semibold text-slate-500 ml-1.5">
                      ({order.paymentStatus})
                    </span>
                  </div>

                  <div className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                    {order.totalProtein}g Protein • {order.totalKcal} kcal
                  </div>
                </div>

                {/* Actions Bar */}
                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  {isPending && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(order, 'Ready')}
                      className="flex-1 py-2 px-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1 active:scale-95 transition-all"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Mark Ready</span>
                    </button>
                  )}

                  {(isPending || isReady) && (
                    <button
                      type="button"
                      onClick={() => onDeliverAndDeduct(order)}
                      className="flex-1 py-2 px-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1 active:scale-95 transition-all"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Review & Deliver</span>
                    </button>
                  )}

                  {!isDelivered && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(order, 'Cancelled')}
                      className="py-2 px-2.5 bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 font-bold text-xs rounded-xl transition-colors"
                      title="Cancel Pre-Order"
                    >
                      Cancel
                    </button>
                  )}

                  {isDelivered && (
                    <div className="w-full text-center py-1 text-xs font-semibold text-slate-400">
                      Completed & Inventory Updated
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
