#![no_std]
use core::arch::wasm32::{i8x16_shuffle, u8x16_splat, u8x16_sub, unreachable, v128_and, v128_load, v128_store};

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { unreachable() }

// El llamador reserva dos regiones disjuntas de w*h*4 y (w*3+1)*h bytes.
#[no_mangle]
pub unsafe extern "C" fn rgb(src: *const u8, dst: *mut u8, w: usize, h: usize) {
    for y in 0..h {
        let fila = src.add((h - 1 - y) * w * 4);
        let salida = dst.add(y * (w * 3 + 1));
        // Guardar la diferencia con la fila de arriba (filtro 2 de PNG) comprime mejor. La primera de la franja no la tiene a mano.
        *salida = if y == 0 { 0 } else { 2 };
        let arriba = if y == 0 { fila } else { fila.add(w * 4) };
        let mascara = u8x16_splat(if y == 0 { 0 } else { 255 });
        let mut x = 0;
        // El siguiente grupo sobrescribe los cuatro bytes sobrantes.
        while x + 6 <= w {
            let previa = v128_and(v128_load(arriba.add(x * 4).cast()), mascara);
            let v = u8x16_sub(v128_load(fila.add(x * 4).cast()), previa);
            let rgb = i8x16_shuffle::<0,1,2,4,5,6,8,9,10,12,13,14,0,0,0,0>(v, v);
            v128_store(salida.add(1 + x * 3).cast(), rgb);
            x += 4;
        }
        while x < w {
            for c in 0..3 {
                let previo = if y == 0 { 0 } else { *arriba.add(x * 4 + c) };
                *salida.add(1 + x * 3 + c) = (*fila.add(x * 4 + c)).wrapping_sub(previo);
            }
            x += 1;
        }
    }
}
