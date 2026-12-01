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

        // toPrecision(15) removes floating-point noise (e.g. 70.07 * 100 = 7006.999999999999)
        const truncated =
            Math.trunc(Number((num * factor).toPrecision(15))) / factor

        return truncated.toFixed(decimals)
    }
}
