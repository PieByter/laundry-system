import { fmtDateTime, fmtQty, fmtRp, fmtWeight } from '@/lib/format';

export default function Receipt({ order, settings = {}, change = 0, method = '' }) {
  const payment = order.payments?.[order.payments.length - 1];
  const paymentMethod = method || payment?.method || '';
  return (
    <div className="receipt">
      <div className="center">
        <div className="receipt-title">{settings.store_name || 'LaundryKu'}</div>
        {settings.tagline ? <div className="receipt-sub">{settings.tagline}</div> : null}
        {settings.address ? <div className="receipt-sub">{settings.address}</div> : null}
        {settings.phone ? <div className="receipt-sub">Telp. {settings.phone}</div> : null}
      </div>
      <hr className="receipt-sep" />
      <div className="receipt-row"><span>No. Order</span><span>{order.code}</span></div>
      <div className="receipt-row"><span>Tanggal</span><span>{fmtDateTime(order.created_at)}</span></div>
      <div className="receipt-row"><span>Pelanggan</span><span>{order.customer_name}</span></div>
      {order.customer_phone ? <div className="receipt-row"><span>Telepon</span><span>{order.customer_phone}</span></div> : null}
      {Number(order.weight_kg) > 0 ? <div className="receipt-row"><span>Berat</span><span>{fmtWeight(order.weight_kg)}</span></div> : null}
      <hr className="receipt-sep" />
      {order.items?.map((item) => (
        <div className="receipt-item" key={item.id}>
          <div className="receipt-item-name">{item.name}</div>
          <div className="receipt-row">
            <span>{fmtQty(item.qty)} {item.unit === 'kg' ? 'kg' : 'pcs'} x {fmtRp(item.price)}</span>
            <span>{fmtRp(item.subtotal)}</span>
          </div>
        </div>
      ))}
      <hr className="receipt-sep" />
      <div className="receipt-row"><span>Subtotal</span><span>{fmtRp(order.subtotal)}</span></div>
      {Number(order.discount) > 0 ? <div className="receipt-row"><span>Diskon</span><span>-{fmtRp(order.discount)}</span></div> : null}
      {Number(order.extra_fee) > 0 ? <div className="receipt-row"><span>Biaya tambahan</span><span>{fmtRp(order.extra_fee)}</span></div> : null}
      <div className="receipt-row receipt-total"><span>TOTAL</span><span>{fmtRp(order.total)}</span></div>
      <div className="receipt-row"><span>Dibayar{paymentMethod ? ` (${paymentMethod})` : ''}</span><span>{fmtRp(order.paid_amount)}</span></div>
      {change > 0 ? <div className="receipt-row"><span>Kembalian</span><span>{fmtRp(change)}</span></div> : null}
      {Number(order.remaining) > 0 ? <div className="receipt-row"><span>Sisa tagihan</span><span>{fmtRp(order.remaining)}</span></div> : null}
      <hr className="receipt-sep" />
      <div className="receipt-row"><span>Estimasi selesai</span><span>{fmtDateTime(order.due_at)}</span></div>
      {order.notes ? <div className="receipt-small" style={{ marginTop: 5, whiteSpace: 'pre-wrap' }}>Catatan: {order.notes}</div> : null}
      <div className="receipt-gap" />
      <div className="receipt-note">{settings.receipt_footer || 'Terima kasih telah laundry di tempat kami.'}</div>
      <div className="receipt-note receipt-small">Simpan struk ini sebagai bukti pengambilan.</div>
    </div>
  );
}
