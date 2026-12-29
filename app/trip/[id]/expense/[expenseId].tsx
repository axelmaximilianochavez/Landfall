import { ExpenseDetail } from '@/components/organisms/expense/expense-detail';
import { ExpenseScreen } from '@/components/templates/trip-screen';

export default function ExpenseDetailScreen() {
  return <ExpenseScreen>{(trip, expense) => <ExpenseDetail trip={trip} expense={expense} />}</ExpenseScreen>;
}
