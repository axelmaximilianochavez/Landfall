import { ExpenseForm } from '@/components/organisms/expense/expense-form';
import { ExpenseScreen } from '@/components/templates/trip-screen';

export default function EditExpense() {
  // Keyed, so the form starts fresh if the route is used again for another expense.
  return (
    <ExpenseScreen>{(trip, expense) => <ExpenseForm key={expense.id} trip={trip} expense={expense} />}</ExpenseScreen>
  );
}
