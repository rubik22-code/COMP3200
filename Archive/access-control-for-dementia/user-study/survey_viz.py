import matplotlib.pyplot as plt
import numpy as np


def plot_likert(results: dict, likert_labels: list):
    """
    Parameters
    ----------
    results : dict
        A mapping from question labels to a list of answers per category.
        It is assumed all lists contain the same number of entries and that
        it matches the length of *category_names*.
    likert_labels : list of str
        The labels of the liker scale.
    
    src: https://matplotlib.org/stable/gallery/lines_bars_and_markers/horizontal_barchart_distribution.html#sphx-glr-gallery-lines-bars-and-markers-horizontal-barchart-distribution-py
    """
    labels = list(results.keys())
    data = np.array(list(results.values()))
    data_cum = data.cumsum(axis=1)
    category_colors = plt.colormaps['coolwarm_r'](
        np.linspace(0.15, 0.85, data.shape[1]))

    fig, ax = plt.subplots(figsize=(9.5, 4))
    ax.invert_yaxis()
    ax.xaxis.set_visible(False)
    ax.set_xlim(0, np.sum(data, axis=1).max())

    for i, (colname, color) in enumerate(zip(likert_labels, category_colors)):
        widths = data[:, i]
        starts = data_cum[:, i] - widths
        rects = ax.barh(labels, widths, left=starts, height=0.5,
                        label=colname, color=color)

        r, g, b, _ = color
        text_color = 'white' if r * g * b < 0.5 else 'black'
        ax.bar_label(rects, label_type='center', color=text_color)
    ax.legend(ncols=len(likert_labels), bbox_to_anchor=(0.5, 1),
              loc='lower center', fontsize='small')

    return fig, ax

def plot_bars(results: list, choices: list, colors: list = None, percent: bool = False, figsize: tuple = (9.5, 3), ncols: int = 1, nrows: int = 1, col_labels: list = None):
    """
    Parameters
    ----------
    results : list of dict
        A mapping from question labels to a list of answers per category.
        It is assumed all lists contain the same number of entries and that
        it matches the length of *categories*.
    choices : list of str
        The labels of the choices.
    
    src: https://matplotlib.org/stable/gallery/lines_bars_and_markers/horizontal_barchart_distribution.html#sphx-glr-gallery-lines-bars-and-markers-horizontal-barchart-distribution-py
    """
    fig, axes = plt.subplots(nrows=nrows, ncols=ncols, figsize=figsize, sharey=True)
    if nrows == 1 and ncols == 1:
        axes = [axes]
    else:
        axes = axes.flatten()

    for col_i, ax in enumerate(axes):
        labels = list(results[col_i].keys())
        data = np.array(list(results[col_i].values()))
        data_cum = data.cumsum(axis=1)

        if colors is None:
            category_colors = plt.colormaps['coolwarm_r'](np.linspace(0.1, 0.9, data.shape[1]))
        else:
            category_colors = colors

        ax.xaxis.set_visible(False)
        ax.set_xlim(0, np.sum(data, axis=1).max())

        for i, (colname, color) in enumerate(zip(choices, category_colors)):
            widths = data[:, i]
            starts = data_cum[:, i] - widths
            rects = ax.barh(labels, widths, left=starts, height=0.5,
                            label=colname, color=color)

            r, g, b, _ = color
            text_color = 'white' if r * g * b < 0.5 else 'black'
            if percent:
                ax.bar_label(rects, label_type='center', color=text_color, fmt=lambda x: f'{x:.0%}' if x > 0.02 else '', fontsize=13)
            else:
                ax.bar_label(rects, label_type='center', color=text_color, fmt=lambda x: int(x) if x > 0.02 else '', fontsize=13)
            ax.tick_params(axis='y', labelsize=14)

        ax.invert_yaxis()

        # if ncols % 2 == 0 and col_i == (nrows - 1) * ncols + ncols // 2:
        #     ax.legend(ncols=len(choices), bbox_to_anchor=(0.4, 0), loc='upper center')
        # elif ncols % 2 == 1 and col_i == (nrows - 1) * ncols + ncols // 2:
        #     ax.legend(ncols=len(choices), bbox_to_anchor=(0.5, -0.05), loc='upper center')
        if col_labels is not None:
            ax.set_title(col_labels[col_i],fontsize=16)

    fig.legend(choices, ncols=len(choices), loc='lower center', bbox_to_anchor=(0.5, 0), fontsize=14)
    plt.tight_layout()
    plt.subplots_adjust(bottom=0.12, wspace=0.1)

    return fig, ax
