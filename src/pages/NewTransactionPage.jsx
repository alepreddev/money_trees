import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { useTransactions } from '@/hooks/useTransactions';
import TransactionForm from '@/components/TransactionForm';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Toast } from '@/lib/toast';
import { getFriendlyErrorMessage } from '@/lib/errors';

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
      Toast.show(msg, { status: 'error' });
      setLoading(false);
      return { error: insertError };
    }

    setLoading(false);
    Toast.show('Movimiento registrado con éxito', { status: 'success' });
    navigate('/transactions');
    return { error: null };
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <header className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={() => navigate(-1)}
          aria-label="Volver"
          title="Volver"
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">Nuevo Movimiento</h1>
          <p className="text-xs text-muted-foreground">
            Registra un ingreso, gasto o transferencia
          </p>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-expense-subtle px-3.5 py-2.5 text-xs text-expense"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Card className="p-6">
        <TransactionForm
          onSubmit={handleCreate}
          loading={loading}
          onCancel={() => navigate(-1)}
        />
      </Card>
    </div>
  );
}
