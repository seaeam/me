import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'

let pitcher, cups, box, stock

export function diningImplement(task: string) {
  if (task === 'pouringDrink') {
    pitcher ??= new Part()
      .cylZ(0.09, 0, -0.12, 0.079, 0.18, 10, 'g')
      .box(0.12, -0.043, 0.047, 0.092, 0.086, 0.022)
      .box(-0.014, -0.023, -0.077, 0.042, 0.046, 0.132, 'k')
      .build('drink-pitcher')

    return pitcher
  }
  if (task === 'restockingCups') {
    cups ??= new Part()
      .cylZ(0.025, 0, -0.07, 0.062, 0.16, 10)
      .cylZ(0.025, 0, 0.07, 0.07, 0.047, 10, 'g')
      .build('stacked-cups')

    return cups
  }
  if (task === 'preparingColdBoxes' || task === 'boxingColdDish') {
    box ??= new Part()
      .box(-0.02, -0.065, -0.045, 0.21, 0.14, 0.062)
      .box(-0.025, -0.072, 0.017, 0.22, 0.152, 0.018, 'g')
      .build('meal-box')

    return box
  }
  if (task === 'checkingStock') {
    stock ??= new Part()
      .box(-0.04, -0.069, -0.01, 0.19, 0.138, 0.019)
      .box(0.101, -0.031, 0.009, 0.038, 0.065, 0.01, 'k')
      .build('stock-sheet')

    return stock
  }
}
