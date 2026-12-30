//
// Prints the width FreeType gives each of the trail's texts in a font file, as the sum of its glyph
// widths, with no hinting and with the slight hinting the runner and this machine use. It leaves
// out kerning, which is the same whichever FreeType is loaded.
// Usage: print-text-widths <font file> <size in pixels> <text>...
//
#include <ft2build.h>
#include FT_FREETYPE_H
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(int argc, char** argv) {
    FT_Library library;
    FT_Face face;
    int major, minor, patch;
    if (argc < 4) {
        fprintf(stderr, "Usage: print-text-widths <font file> <size in pixels> <text>...\n");
        return 2;
    }
    if (FT_Init_FreeType(&library)) {
        fprintf(stderr, "FreeType did not start.\n");
        return 1;
    }
    if (FT_New_Face(library, argv[1], 0, &face)) {
        fprintf(stderr, "FreeType could not open %s.\n", argv[1]);
        return 1;
    }
    FT_Library_Version(library, &major, &minor, &patch);
    FT_Set_Pixel_Sizes(face, 0, atoi(argv[2]));
    printf("FreeType %d.%d.%d, %s %spx\n", major, minor, patch, strrchr(argv[1], '/') + 1, argv[2]);
    for (int text = 3; text < argc; text += 1) {
        double unhinted = 0;
        double hinted = 0;
        printf("  %-14s", argv[text]);
        for (const char* letter = argv[text]; *letter; letter += 1) {
            FT_UInt glyph = FT_Get_Char_Index(face, (unsigned char)*letter);
            if (FT_Load_Glyph(face, glyph, FT_LOAD_NO_HINTING)) return 1;
            double unhintedWidth = face->glyph->linearHoriAdvance / 65536.0;
            if (FT_Load_Glyph(face, glyph, FT_LOAD_TARGET_LIGHT)) return 1;
            double hintedWidth = face->glyph->advance.x / 64.0;
            unhinted += unhintedWidth;
            hinted += hintedWidth;
            printf(" %c:%.2f>%.0f", *letter, unhintedWidth, hintedWidth);
        }
        printf("  unhinted %.2f, hinted %.2f\n", unhinted, hinted);
    }
    return 0;
}
