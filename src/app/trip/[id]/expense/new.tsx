import { ExpenseForm } from '@/components/organisms/expense/expense-form';
import { TripScreen } from '@/components/templates/trip-screen';

export default function NewExpense() {
  return <TripScreen>{(trip) => <ExpenseForm trip={trip} />}</TripScreen>;
}
