/* CMakeLists.txt を参照 */
#include <zmk/endpoints.h>

struct zmk_endpoint_instance __wrap_zmk_endpoint_get_selected(void) {
    return (struct zmk_endpoint_instance){.transport = ZMK_TRANSPORT_USB};
}
