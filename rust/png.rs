#![no_std]
use core::arch::wasm32::*;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { unreachable() }

// El llamador reserva dos regiones disjuntas de w*h*4 y (w*3+1)*h bytes.
#[no_mangle]
pub unsafe extern "C" fn rgb(src: *const u8, dst: *mut u8, w: usize, h: usize) {
    for y in 0..h {
        let fila = src.add((h - 1 - y) * w * 4);
        let salida = dst.add(y * (w * 3 + 1));
        *salida = 0;
        let mut x = 0;
        // El siguiente grupo sobrescribe los cuatro bytes sobrantes.
        while x + 6 <= w {
            let v = v128_load(fila.add(x * 4).cast());
            let rgb = i8x16_shuffle::<0,1,2,4,5,6,8,9,10,12,13,14,0,0,0,0>(v, v);
            v128_store(salida.add(1 + x * 3).cast(), rgb);
            x += 4;
        }
        while x < w {
            core::ptr::copy_nonoverlapping(fila.add(x * 4), salida.add(1 + x * 3), 3);
            x += 1;
        }
    }
}
