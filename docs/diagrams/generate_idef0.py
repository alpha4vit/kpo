#!/usr/bin/env python3
"""
IDEF0 Context Diagram (Level A-0) Generator
Electronic Queue Management System — "Программа управления очередью клиентов в учреждении"

Strict IDEF0 compliance:
- Single central activity box (A0)
- Open-ended arrows only (no boxes on inputs/controls/mechanisms/outputs)
- Orthogonal arrows with clean text labels
- High-resolution PNG output at 300 DPI
"""

import matplotlib
matplotlib.use('Agg')  # Non-interactive backend
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.patches import FancyArrowPatch
import matplotlib.font_manager as fm
import os
import sys

# ============================================================
# CONFIGURATION
# ============================================================

# Canvas: wide landscape, 300 DPI
WIDTH_IN = 16.0   # inches
HEIGHT_IN = 9.0   # inches
DPI = 300

# Central box dimensions (in data coordinates 0..1)
BOX_X = 0.35
BOX_Y = 0.30
BOX_W = 0.30
BOX_H = 0.40

# Margins for arrow start/end points
MARGIN = 0.06

# Font configuration
FONT_FAMILY = 'DejaVu Sans'
TITLE_SIZE = 22
BOX_TEXT_SIZE = 16
BOX_CODE_SIZE = 14
ARROW_LABEL_SIZE = 12
ARROW_LABEL_PAD = 0.015  # distance from arrow line

# Colors
BOX_FACE = '#FFFFFF'
BOX_EDGE = '#000000'
BOX_EDGE_WIDTH = 2.5
ARROW_COLOR = '#333333'
ARROW_WIDTH = 2.0
ARROW_HEAD_WIDTH = 12
ARROW_HEAD_LENGTH = 10
TEXT_COLOR = '#000000'

# ============================================================
# DATA: Arrow definitions (relative to box)
# ============================================================

# INPUTS: Left side, horizontal arrows pointing RIGHT into box left edge
# Format: (y_position, label_text)
INPUTS = [
    (BOX_Y + BOX_H * 0.75, 'Посетители\n(обращения клиентов)'),
    (BOX_Y + BOX_H * 0.25, 'Данные предварительной записи\n(коды брони)'),
]

# CONTROLS: Top side, vertical arrows pointing DOWN into box top edge
# Format: (x_position, label_text)
CONTROLS = [
    (BOX_X + BOX_W * 0.20, 'Регламент обслуживания\nи расписание работы'),
    (BOX_X + BOX_W * 0.50, 'Приоритеты услуг\nи правила маршрутизации'),
    (BOX_X + BOX_W * 0.80, 'Параметры конфигурации окон\nи справочник услуг'),
]

# MECHANISMS: Bottom side, vertical arrows pointing UP into box bottom edge
# Format: (x_position, label_text)
MECHANISMS = [
    (BOX_X + BOX_W * 0.20, 'Программная система\n(Ktor, Kafka, PostgreSQL, Web UI)'),
    (BOX_X + BOX_W * 0.50, 'Операторы окон\nобслуживания'),
    (BOX_X + BOX_W * 0.80, 'Сенсорный терминал\nи информационное табло'),
]

# OUTPUTS: Right side, horizontal arrows pointing RIGHT away from box right edge
# Format: (y_position, label_text)
OUTPUTS = [
    (BOX_Y + BOX_H * 0.75, 'Обслуженные клиенты'),
    (BOX_Y + BOX_H * 0.50, 'Электронные талоны\nи уведомления на табло'),
    (BOX_Y + BOX_H * 0.25, 'Журнал событий, архив\nи статистика обслуживания'),
]

# ============================================================
# HELPER FUNCTIONS
# ============================================================

def setup_fonts():
    """Ensure DejaVu Sans is available for Cyrillic."""
    # Try to find DejaVu Sans
    font_paths = fm.findSystemFonts(fontpaths=None, fontext='ttf')
    dejavu = [p for p in font_paths if 'dejavu' in p.lower() and 'sans' in p.lower()]
    if dejavu:
        fm.fontManager.addfont(dejavu[0])
        plt.rcParams['font.family'] = 'DejaVu Sans'
    else:
        # Fallback to any sans-serif with Cyrillic support
        plt.rcParams['font.family'] = 'sans-serif'
        plt.rcParams['font.sans-serif'] = ['DejaVu Sans', 'Arial', 'Liberation Sans', 'Noto Sans']


def draw_horizontal_arrow(ax, x_start, x_end, y, label, label_above=True, direction='right'):
    """
    Draw a horizontal open-ended arrow with label.
    direction: 'right' (arrow points right) or 'left' (arrow points left)
    """
    # Arrow line
    arrow = FancyArrowPatch(
        (x_start, y), (x_end, y),
        arrowstyle='-|>',
        mutation_scale=ARROW_HEAD_WIDTH,
        linewidth=ARROW_WIDTH,
        color=ARROW_COLOR,
        shrinkA=0,
        shrinkB=0,
    )
    ax.add_patch(arrow)

    # Label position
    label_x = (x_start + x_end) / 2
    if label_above:
        label_y = y + ARROW_LABEL_PAD
        va = 'bottom'
    else:
        label_y = y - ARROW_LABEL_PAD
        va = 'top'

    # Draw label with slight background for readability on busy backgrounds
    ax.text(
        label_x, label_y, label,
        fontsize=ARROW_LABEL_SIZE,
        color=TEXT_COLOR,
        ha='center', va=va,
        fontfamily=FONT_FAMILY,
        linespacing=1.3,
        bbox=dict(boxstyle='round,pad=0.3', facecolor='white', edgecolor='none', alpha=0.85)
    )


def draw_vertical_arrow(ax, x, y_start, y_end, label, label_left=True, direction='down'):
    """
    Draw a vertical open-ended arrow with label.
    direction: 'down' (arrow points down) or 'up' (arrow points up)
    """
    arrow = FancyArrowPatch(
        (x, y_start), (x, y_end),
        arrowstyle='-|>',
        mutation_scale=ARROW_HEAD_WIDTH,
        linewidth=ARROW_WIDTH,
        color=ARROW_COLOR,
        shrinkA=0,
        shrinkB=0,
    )
    ax.add_patch(arrow)

    # Label position
    label_y = (y_start + y_end) / 2
    if label_left:
        label_x = x - ARROW_LABEL_PAD
        ha = 'right'
    else:
        label_x = x + ARROW_LABEL_PAD
        ha = 'left'

    ax.text(
        label_x, label_y, label,
        fontsize=ARROW_LABEL_SIZE,
        color=TEXT_COLOR,
        ha=ha, va='center',
        fontfamily=FONT_FAMILY,
        linespacing=1.3,
        rotation=90 if label_left else -90,
        rotation_mode='anchor',
        bbox=dict(boxstyle='round,pad=0.3', facecolor='white', edgecolor='none', alpha=0.85)
    )


def wrap_text(text, max_chars=22):
    """Simple text wrapping for long labels."""
    lines = text.split('\n')
    wrapped = []
    for line in lines:
        if len(line) <= max_chars:
            wrapped.append(line)
        else:
            # Split at space near max_chars
            words = line.split(' ')
            current = ''
            for w in words:
                if len(current) + len(w) + 1 <= max_chars:
                    current += (' ' + w) if current else w
                else:
                    wrapped.append(current)
                    current = w
            if current:
                wrapped.append(current)
    return '\n'.join(wrapped)


# ============================================================
# MAIN GENERATION
# ============================================================

def generate_idef0():
    setup_fonts()

    fig, ax = plt.subplots(figsize=(WIDTH_IN, HEIGHT_IN), dpi=DPI)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.set_aspect('equal')
    ax.axis('off')

    # --------------------------------------------------------
    # 1. CENTRAL ACTIVITY BOX (A0)
    # --------------------------------------------------------
    box = mpatches.FancyBboxPatch(
        (BOX_X, BOX_Y), BOX_W, BOX_H,
        boxstyle='round,pad=0.01,rounding_size=0.005',
        facecolor=BOX_FACE,
        edgecolor=BOX_EDGE,
        linewidth=BOX_EDGE_WIDTH,
        zorder=10,
    )
    ax.add_patch(box)

    # Box text: centered, multi-line
    ax.text(
        BOX_X + BOX_W / 2, BOX_Y + BOX_H / 2 + 0.02,
        'Управление очередью\nклиентов в учреждении',
        fontsize=BOX_TEXT_SIZE,
        color=TEXT_COLOR,
        ha='center', va='center',
        fontfamily=FONT_FAMILY,
        fontweight='bold',
        linespacing=1.25,
        zorder=11,
    )

    # Node code A0 in bottom-right corner inside box
    ax.text(
        BOX_X + BOX_W - 0.015, BOX_Y + 0.015,
        'A0',
        fontsize=BOX_CODE_SIZE,
        color=TEXT_COLOR,
        ha='right', va='bottom',
        fontfamily=FONT_FAMILY,
        fontweight='bold',
        zorder=11,
    )

    # --------------------------------------------------------
    # 2. INPUTS (Left) — horizontal arrows pointing RIGHT
    # --------------------------------------------------------
    for y, label in INPUTS:
        # Arrow from left margin to box left edge
        draw_horizontal_arrow(
            ax,
            x_start=MARGIN,
            x_end=BOX_X,
            y=y,
            label=wrap_text(label, max_chars=18),
            label_above=True,
            direction='right'
        )

    # --------------------------------------------------------
    # 3. CONTROLS (Top) — vertical arrows pointing DOWN
    # --------------------------------------------------------
    for x, label in CONTROLS:
        # Arrow from top margin to box top edge
        draw_vertical_arrow(
            ax,
            x=x,
            y_start=1.0 - MARGIN,
            y_end=BOX_Y + BOX_H,
            label=wrap_text(label, max_chars=16),
            label_left=True,
            direction='down'
        )

    # --------------------------------------------------------
    # 4. MECHANISMS (Bottom) — vertical arrows pointing UP
    # --------------------------------------------------------
    for x, label in MECHANISMS:
        # Arrow from bottom margin to box bottom edge
        draw_vertical_arrow(
            ax,
            x=x,
            y_start=MARGIN,
            y_end=BOX_Y,
            label=wrap_text(label, max_chars=16),
            label_left=True,
            direction='up'
        )

    # --------------------------------------------------------
    # 5. OUTPUTS (Right) — horizontal arrows pointing RIGHT
    # --------------------------------------------------------
    for y, label in OUTPUTS:
        # Arrow from box right edge to right margin
        draw_horizontal_arrow(
            ax,
            x_start=BOX_X + BOX_W,
            x_end=1.0 - MARGIN,
            y=y,
            label=wrap_text(label, max_chars=18),
            label_above=True,
            direction='right'
        )

    # --------------------------------------------------------
    # 6. TITLE
    # --------------------------------------------------------
    ax.text(
        0.5, 0.96,
        'IDEF0 Context Diagram (Level A-0)\nСистема: Программа управления очередью клиентов в учреждении',
        fontsize=TITLE_SIZE,
        color=TEXT_COLOR,
        ha='center', va='top',
        fontfamily=FONT_FAMILY,
        fontweight='bold',
        linespacing=1.3,
    )

    # --------------------------------------------------------
    # SAVE
    # --------------------------------------------------------
    output_dir = os.path.dirname(os.path.abspath(__file__))
    png_path = os.path.join(output_dir, 'idef0_context.png')
    svg_path = os.path.join(output_dir, 'idef0_context.svg')

    plt.savefig(png_path, dpi=DPI, bbox_inches='tight', facecolor='white', edgecolor='none')
    plt.savefig(svg_path, bbox_inches='tight', facecolor='white', edgecolor='none')
    plt.close(fig)

    print(f'✅ Generated: {png_path} ({WIDTH_IN*DPI:.0f}x{HEIGHT_IN*DPI:.0f} px @ {DPI} DPI)')
    print(f'✅ Generated: {svg_path}')
    return png_path, svg_path


if __name__ == '__main__':
    try:
        generate_idef0()
    except Exception as e:
        print(f'❌ Error: {e}', file=sys.stderr)
        import traceback
        traceback.print_exc()
        sys.exit(1)
