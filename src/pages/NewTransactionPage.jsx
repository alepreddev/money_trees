import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTransactions } from '@/hooks/useTransactions';
import TransactionForm from '@/components/TransactionForm';
import { Toast } from '@/lib/alerts/alerts';
import { getFriendlyErrorMessage } from '@/lib/errors';
import '@/styles/transactions.css';

/**
 * NewTransactionPage — Página dedicada para registro rápido de transacciones.
 * Usa `useTransactions({ enabled: false })` para evitar consultas innecesarias del historial.
 */
export default function NewTransactionPage() {
  const navigate = useNavigate();
  const { createTransaction } = useTransactions({ enabled: false });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleCreate(data) {
    setLoading(true);
    setError(null);

    const { error: insertError } = await createTransaction(data);

    if (insertError) {
      const msg = getFriendlyErrorMessage(insertError, 'No se pudo registrar el movimiento.');
      setError(msg);
      Toast.show(msg, { type: 'ios', status: 'error' });
      setLoading(false);
      return { error: insertError };
    }

    setLoading(false);
    Toast.show('Movimiento registrado con éxito', { type: 'ios', status: 'success' });
    // Redirigir al historial una vez creado
    navigate('/transactions');
    return { error: null };
  }

  return (
    <div className="new-tx-page">
      <header className="page-header" style={{ marginBottom: '1.5rem' }}>
        <h2 className="page-header__title">Nuevo Movimiento</h2>
        <p className="page-header__subtitle">Registra un ingreso, gasto o transferencia</p>
      </header>

      {error && <div className="page-error" role="alert">{error}</div>}

      <div className="auth-card" style={{ maxWidth: '600px', margin: '0 auto', width: '100%' }}>
        <TransactionForm
          onSubmit={handleCreate}
          loading={loading}
          onCancel={() => navigate(-1)}
        />
      </div>
    </div>
  );
}
