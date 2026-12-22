import { addDays, addMonths, parseISODate } from './dates.js'
import { round2 } from './format.js'

function makeSample({
  id,
  name,
  type,
  totalAmount,
  monthlyPayment = 0,
  paidInstallments = 0,
  nextDueDate,
  notes,
  frequency = 'monthly',
}) {
  const anchorDay = parseISODate(nextDueDate).day
  const payments = []

  if (frequency === 'monthly' && monthlyPayment > 0) {
    for (let index = 1; index <= paidInstallments; index += 1) {
      const date = addMonths(nextDueDate, -index, anchorDay)
      payments.push({
        id: `${id}_pay_${index}`,
        amount: round2(monthlyPayment),
        date,
        note: `Installment ${paidInstallments - index + 1}`,
        cyclesAdvanced: 1,
      })
    }
  }

  const remainingBalance = round2(Math.max(0, totalAmount - monthlyPayment * paidInstallments))
  const startMonth = addMonths(nextDueDate, -(paidInstallments + 2), anchorDay)

  return {
    id,
    name,
    type,
    totalAmount: round2(totalAmount),
    remainingBalance: frequency === 'once' ? round2(totalAmount) : remainingBalance,
    monthlyPayment: frequency === 'monthly' ? round2(monthlyPayment) : 0,
    frequency,
    nextDueDate,
    anchorDay,
    notes,
    createdAt: `${startMonth}T08:00:00.000Z`,
    payments,
  }
}

/**
 * Realistic demo data built relative to today so the due-date states always
 * make sense when someone tries the app.
 */
export function createSampleDebts(today) {
  return [
    makeSample({
      id: 'sample_spaylater',
      name: 'SPayLater · iPhone 15',
      type: 'spaylater',
      totalAmount: 30000,
      monthlyPayment: 2000,
      paidInstallments: 4,
      nextDueDate: addDays(today, 5),
      notes: '0% installment plan, 24 months.',
    }),
    makeSample({
      id: 'sample_sloan',
      name: 'Sloan · Emergency cash',
      type: 'sloan',
      totalAmount: 30000,
      monthlyPayment: 2500,
      paidInstallments: 3,
      nextDueDate: addDays(today, 11),
      notes: '6-month cash loan.',
    }),
    makeSample({
      id: 'sample_personal',
      name: 'Personal · Kuya Mark',
      type: 'personal',
      totalAmount: 9000,
      monthlyPayment: 1500,
      paidInstallments: 2,
      nextDueDate: addDays(today, 2),
      notes: 'Hulugan every payday.',
    }),
    makeSample({
      id: 'sample_credit',
      name: 'Credit card · BPI',
      type: 'credit',
      totalAmount: 4200,
      nextDueDate: addDays(today, 18),
      notes: 'Statement balance this month.',
      frequency: 'once',
    }),
  ]
}
