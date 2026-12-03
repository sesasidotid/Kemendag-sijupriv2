import { Pipe, PipeTransform } from '@angular/core'

@Pipe({
    name: 'truncateDecimal',
    standalone: true,
})
export class TruncateDecimalPipe implements PipeTransform {
    // transform(value: unknown, ...args: unknown[]): unknown {
    //     return null
    // }

    transform(
        value: string | number | null | undefined,
        decimals: number = 2,
    ): string {
        if (value === null || value === undefined) {
            return '-'
        }

        const num = parseFloat(value.toString())

        if (isNaN(num)) {
            return '-'
        }

        const factor = Math.pow(10, decimals)

        // Round half up (away from zero), e.g. 70.069 -> 70.07, 0.035 -> 0.04.
        // toPrecision(15) removes floating-point noise first
        // (e.g. 0.035 * 100 = 3.4999999999999996, which would otherwise round down).
        const scaled = Number((Math.abs(num) * factor).toPrecision(15))
        const rounded = (Math.sign(num) * Math.round(scaled)) / factor

        return rounded.toFixed(decimals)
    }
}
