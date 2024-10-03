import pandas as pd
import constants

def process_raw_data(csv_path: str):
    """
    Reads a CSV file from the specified path and returns it as a pandas DataFrame.
    Args:
        csv_path (str): The file path to the CSV file to be read.
    Returns:
        pandas.DataFrame: A DataFrame containing the data from the CSV file.
    """
    df = pd.read_csv(csv_path, skipinitialspace = True)[2:]

    # remove non-finished responses
    df = df.loc[df["Finished"].str.lower() == "true", :]

    # remove non-consent participants
    df = df.loc[df[constants.CONSENT_Q] != "", :]
    df = df.drop(columns=[constants.CONSENT_Q])

    # remove participants who failed attention check
    df = check_attention(df, constants.ATTN_Q, constants.ATTN_ANS, remove_failures=True)

    # remove participants who failed the demographic questions
    for key, values in constants.TO_REMOVE.items():
        if key in constants.DEMOGRAPHIC_Q_LABELS:
            col = constants.DEMOGRAPHIC_Q[constants.DEMOGRAPHIC_Q_LABELS.index(key)]
        else:
            col = key
        df[col] = df[col].str.strip()
        if col in df.columns:
            failed = df.loc[df[col].isin(values), :]
            passed = df.loc[~df[col].isin(values), :]
            print(f"Restriction - {key}({col}) - Passed:", passed.shape[0],
                "out of", df.shape[0], "participants")
            if failed.shape[0] > 0:
                print("Failed participants: ")
                print(failed["PROLIFIC_PID"].values)
            df = passed

    # remove participants who finished the survey too fast
    df = df.rename(columns={"Duration (in seconds)": "Duration"})
    df["Duration"] = df["Duration"].astype(int)
    too_fast = df.loc[df["Duration"] <= 180, :]
    if too_fast.shape[0] > 0:
        print(f"Participants who finished too fast ({too_fast.shape[0]}/{df.shape[0]}):")
        print(too_fast["PROLIFIC_PID"].values)
    df = df.loc[df["Duration"] > 180, :]

    # remove non-necessary data
    to_drop_columns = ["StartDate", "EndDate", "Status", "Progress", 
                       "Finished", "RecordedDate",  "ResponseId", 
                       "DistributionChannel", "UserLanguage", "PROLIFIC_PID", 
                       "STUDY_ID", "SESSION_ID"]
    to_drop_columns += constants.ATTN_Q_ALL
    to_drop_columns = [col for col in to_drop_columns if col in df.columns]
    df = df.drop(columns=to_drop_columns)

    # strip whitespace from all columns
    df = df.apply(lambda x: x.str.strip() if x.dtype == object else x)

    print(df)
    print(df.columns)
    print("Average time spent:", df["Duration"].mean())

    return df

def export_df(df: pd.DataFrame, csv_path: str):
    """
    Exports the DataFrame to a CSV file at the specified path.
    Args:
        df (pandas.DataFrame): The DataFrame to be exported.
        csv_path (str): The file path where the CSV file will be saved.
    """
    df.to_csv(csv_path, index=False)


def get_demographics(df: pd.DataFrame, demographic_q: list, demographic_labels: list):
    """
    Extracts demographic information from the DataFrame.
    Args:
        df (pandas.DataFrame): The DataFrame containing the survey data.
        demographic_q (list): The column names for the demographic questions.
        demographic_labels (list): The labels for the demographic questions.
    Returns:
        pandas.DataFrame: A DataFrame containing the demographic information.
    """
    print("Average time spent:", df["Duration"].mean())
    print("Median time spent:", df["Duration"].quantile(0.5))

    demographics = df.loc[:, demographic_q]
    demographics.columns = demographic_labels

    for col in demographics.columns:
        print(demographics[col].value_counts())
        print("")
    
    return demographics

def check_attention(df: pd.DataFrame, attn_checks: list, correct_answers: list, 
                    remove_failures: bool = True):
    """
    Checks if the attention check questions are answered correctly in the DataFrame.
    Args:
        df (pandas.DataFrame): The DataFrame containing the survey data.
        attn_checks (list): The column name for the attention check question.
        correct_answers (list): The correct answers for the attention check question.
        remove_failures (bool): If True, removes rows where the attention check failed.
    Returns:
        pandas.DataFrame: If remove_failures == Ture, return the DataFrame without 
        failed participants. If remove_failures == False, then return the dataframe 
        with an additional column indicating if the attention check was passed.
    """
    df["final_attn_check"] = True

    # Check if the attention check questions are answered correctly
    for i in range(len(attn_checks)):
        attn_check = attn_checks[i]
        df["final_attn_check"] = df["final_attn_check"] & (df[attn_check] == correct_answers[i])

    # print out the results of the attention check
    print("Attention Check Passed:", df[df["final_attn_check"]].shape[0],
          "out of", df.shape[0], "participants")
    print("Attention Check Failed:", df[~df["final_attn_check"]].shape[0],
          "participants")
    if df[~df["final_attn_check"]].shape[0] > 0:
        print("Failed participants: ")
        print(df[~df["final_attn_check"]]["PROLIFIC_PID"].values)
    
    df = df.drop(columns=attn_checks)

    # If remove_failures is True, remove rows where the attention check failed
    if remove_failures:
        df = df.loc[df["final_attn_check"], :]
        df = df.drop(columns=["final_attn_check"])
    
    # df = df.reset_index()
    df.loc[:, ["PID"]] = df.index - 1

    return df


def combine_branches(df: pd.DataFrame, combined_name: str, col1: str, col2: str):
    df[combined_name] = df[col1].fillna(df[col2])
    df = df.drop(columns=[col1, col2])
    return df

def multi_choice_to_list(df: pd.DataFrame, col: str, to_replace: dict, sep: str = ",", fillna: str = "Prefer not to say"):
    """
    Converts a multi-choice column in the DataFrame to a list of choices.
    Args:
        df (pandas.DataFrame): The DataFrame containing the survey data.
        col (str): The column name for the multi-choice question.
        to_replace (dict): A dictionary mapping the original values to the new values (if `,` is part of the original values).
        sep (str): The separator used in the multi-choice question.
    Returns:
        pandas.DataFrame: A DataFrame with the multi-choice column converted to a list.
        pandas.Series: A series of all choices from the multi-choice column.
    """
    df[col] = df[col].str.strip()  # remove spaces
    df[col] = df[col].fillna(fillna)  # fill NaN values with "Prefer not to say"
    for orig_word, code in to_replace.items():
        df[col] = df[col].str.replace(orig_word, code, regex=False)
    df[col] = df[col].str.split(sep)
    multi_choices = df[col].sum()
    return df, pd.Series(multi_choices, name=col)