//
// Prints the width FreeType gives texts in a font file at 14px, as the sum of their glyph widths
// without kerning, in each hinting mode, to show in which mode two FreeType versions differ.
// Usage: print-text-widths <font file> <text>...
//
#include <ft2build.h>
#include FT_FREETYPE_H
#include <stdio.h>

typedef struct {
    // The name printed for the mode.
    const char* name;

    // The flags the glyphs are loaded with.
    int flags;
} HintingMode;

static const HintingMode modes[] = {
    { "no hinting", FT_LOAD_NO_HINTING },
    { "light", FT_LOAD_TARGET_LIGHT },
    { "normal", FT_LOAD_TARGET_NORMAL },
    { "normal, automatic hinter forced", FT_LOAD_TARGET_NORMAL | FT_LOAD_FORCE_AUTOHINT },
    { "normal, automatic hinter off", FT_LOAD_TARGET_NORMAL | FT_LOAD_NO_AUTOHINT },
};

int main(int argc, char** argv) {
    FT_Library library;
    FT_Face face;
    int major, minor, patch;
    if (argc < 3) {
        fprintf(stderr, "Usage: print-text-widths <font file> <text>...\n");
        return 2;
    }
    if (FT_Init_FreeType(&library) || FT_New_Face(library, argv[1], 0, &face) || FT_Set_Pixel_Sizes(face, 0, 14)) {
        fprintf(stderr, "FreeType could not open %s.\n", argv[1]);
        return 1;
    }
    FT_Library_Version(library, &major, &minor, &patch);
    printf("FreeType %d.%d.%d\n", major, minor, patch);
    for (size_t mode = 0; mode < sizeof(modes) / sizeof(modes[0]); mode += 1) {
        printf("  %-32s", modes[mode].name);
        for (int text = 2; text < argc; text += 1) {
            double width = 0;
            for (const char* letter = argv[text]; *letter; letter += 1) {
                if (FT_Load_Char(face, (unsigned char)*letter, modes[mode].flags)) {
                    fprintf(stderr, "FreeType could not load %c.\n", *letter);
                    return 1;
                }
                width += face->glyph->advance.x / 64.0;
            }
            printf("  %s=%.0f", argv[text], width);
        }
        printf("\n");
    }
    return 0;
}
